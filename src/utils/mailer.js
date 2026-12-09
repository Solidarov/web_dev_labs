const nodemailer = require('nodemailer');
const eventBus = require('./eventBus');
const { handlers, enqueue } = require('./queue');

const port = Number(process.env.SMTP_PORT) || 587;

// Without SMTP_HOST, messages are rendered as JSON and never leave the machine
const transport = process.env.SMTP_HOST
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    })
  : nodemailer.createTransport({ jsonTransport: true });

const sendResetEmail = async ({ email, token }) => {
  const link = `${process.env.APP_URL}/reset-password?token=${token}`;
  const info = await transport.sendMail({
    from: process.env.MAIL_FROM,
    to: email,
    subject: 'Password reset',
    text: `Use this token to reset your password (valid for 15 minutes): ${token}\n\n${link}`,
    html: `<p>Use this token to reset your password (valid for 15 minutes): <code>${token}</code></p><p><a href="${link}">Reset password</a></p>`,
  });
  const preview = nodemailer.getTestMessageUrl(info);
  if (preview) console.log(`Password reset email preview: ${preview}`);
  return info;
};

handlers.resetEmail = sendResetEmail;

// Sent by the worker with retries; the job (and the token in it) is removed once it ends either way
eventBus.on('passwordResetRequested', (data) =>
  enqueue('resetEmail', data, {
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
    removeOnFail: true,
  }).catch((err) => console.error('Password reset email not queued:', err.message)),
);

module.exports = { sendResetEmail };
