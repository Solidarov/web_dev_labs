const { z } = require('zod');
const prisma = require('./prisma');
const eventBus = require('./eventBus');
const cacheStore = require('./cache');

// `by` is the acting user, so listeners can tell owners from admins
const changed = (model, action, data, by) =>
  eventBus.emit('entityChanged', { model, action, data, by });

// filters: { queryParam: (value) => whereFragment }; a filter may throw a ZodError for bad input
// cache: list responses are cached in Redis; only for models without a per-user scope
module.exports = (
  model,
  include,
  { scope = () => ({}), search = [], sort = ['id'], filters = {}, cache = false } = {},
) => ({
  listOptions: { search, sort, filters: Object.keys(filters) },
  create: async (req, res, next) => {
    try {
      const item = await prisma[model].create({ data: req.body, include });
      changed(model, 'created', item, req.user?.id);
      if (cache) await cacheStore.invalidate();
      res.status(201).json(item);
    } catch (err) {
      next(err);
    }
  },
  list: async (req, res, next) => {
    try {
      const { query } = req;
      const page = Math.max(1, parseInt(query.page) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(query.limit) || 10));
      const field = z.enum(sort).default(sort[0]).parse(query.sort);
      const order = z.enum(['asc', 'desc']).default('asc').parse(query.order);
      const q = z.string().max(100).optional().parse(query.q);
      const where = {
        AND: [
          scope(req),
          q && search.length
            ? { OR: search.map((f) => ({ [f]: { contains: q, mode: 'insensitive' } })) }
            : {},
          ...Object.entries(filters)
            .filter(([key]) => query[key] !== undefined)
            .map(([key, filter]) => filter(query[key])),
        ],
      };
      // Key from the validated parameters only (filters were parsed while building `where`)
      const params = [page, limit, field, order, q, ...Object.keys(filters).map((k) => query[k])];
      const cached = cache ? await cacheStore.getList(model, JSON.stringify(params)) : {};
      if (cached.hit) return res.set('X-Cache', 'HIT').type('json').send(cached.hit);
      const [data, total] = await prisma.$transaction([
        prisma[model].findMany({
          where,
          include,
          orderBy: [{ [field]: order }, { id: order }],
          skip: (page - 1) * limit,
          take: limit,
        }),
        prisma[model].count({ where }),
      ]);
      const body = { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
      if (cache) {
        await cacheStore.setList(cached.key, body);
        res.set('X-Cache', 'MISS');
      }
      res.json(body);
    } catch (err) {
      if (err instanceof z.ZodError) return res.status(400).json({ error: 'Invalid query' });
      next(err);
    }
  },
  get: async (req, res, next) => {
    try {
      const item = await prisma[model].findFirst({
        where: { id: req.params.id, ...scope(req) },
        include,
      });
      if (!item) return res.status(404).json({ error: 'Not found' });
      res.json(item);
    } catch (err) {
      next(err);
    }
  },
  update: async (req, res, next) => {
    try {
      const item = await prisma[model].update({
        where: { id: req.params.id, ...scope(req) },
        data: req.body,
        include,
      });
      changed(model, 'updated', item, req.user?.id);
      if (cache) await cacheStore.invalidate();
      res.json(item);
    } catch (err) {
      next(err);
    }
  },
  remove: async (req, res, next) => {
    try {
      const item = await prisma[model].delete({ where: { id: req.params.id, ...scope(req) } });
      changed(model, 'deleted', item, req.user?.id);
      if (cache) await cacheStore.invalidate();
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },
});
