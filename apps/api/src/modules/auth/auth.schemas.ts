import {
  loginSchema as baseLoginSchema,
  registerSchema as baseRegisterSchema,
} from "@stockflow/contracts";

export const loginSchema = baseLoginSchema.strict();
export const registerSchema = baseRegisterSchema.strict();

export type {
  LoginInput,
  LoginRequest,
  RegisterInput,
  RegisterRequest,
} from "@stockflow/contracts";
