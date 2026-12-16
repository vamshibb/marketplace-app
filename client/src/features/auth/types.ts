export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  displayName: string;
  email: string;
  password: string;
}

export interface UserSummary {
  id: string;
  email: string;
  displayName: string | null;
  role: "USER" | "ADMIN";
  status: "ACTIVE" | "SUSPENDED";
}

export interface AuthSession {
  token: string;
  user: UserSummary;
}

export interface UpdateProfileRequest {
  displayName: string;
}
