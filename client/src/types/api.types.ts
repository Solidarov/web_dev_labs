// Shapes of our API's responses. Dates are UTC strings in ISO format

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
  createdAt: string;
}

// GET /users/:id also returns the profile (bio is set only when the user is created)
export interface UserDetails extends User {
  profile: { bio: string | null } | null;
}

export interface Tokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponse extends Tokens {
  user: User;
}

export interface Category {
  id: string;
  name: string;
}

export interface Resource {
  id: string;
  name: string;
  description: string | null;
  categories: Category[];
}

export interface Attachment {
  id: string;
  originalName: string;
  mimetype: string;
  size: number;
  uploadedAt: string;
}

export interface Booking {
  id: string;
  userId: string;
  resourceId: string;
  startTime: string;
  endTime: string;
  attachments: Attachment[] | null;
  resource: Pick<Resource, 'id' | 'name'>;
  user: Pick<User, 'id' | 'name'>;
}

// Only the owner's own notifications come from the API, admins included
export interface Notification {
  id: string;
  userId: string;
  message: string;
  type: 'booking' | 'security' | 'system';
  priority: 'low' | 'normal' | 'high';
  read: boolean;
  createdAt: string;
}

// Query parameters every list accepts; filters are added per entity
export interface ListParams {
  page?: number;
  limit?: number;
  q?: string;
  sort?: string;
  order?: 'asc' | 'desc';
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// `details` comes with validation errors: what is wrong and in which field
export interface ApiError {
  error: string;
  details?: { path: (string | number)[]; message: string }[];
}
