import { graphqlRequest, type GraphQLRequestOptions } from '@/src/lib/graphqlClient';
import type {
  AuthPayload,
  CityInfoItem,
  RegisterInput,
  UpdateProfileInput,
  UserProfile,
} from '../types';

const USER_FIELDS = `
  id
  name
  email
  phone
  profilePictureUrl
  phoneVerified
  createdAt
`;

const SUPPORTED_CITIES_QUERY = `
  query SupportedCities {
    supportedCities {
      name
      isActive
      note
    }
  }
`;

const REGISTER_MUTATION = `
  mutation Register($input: RegisterInput!) {
    register(input: $input) {
      accessToken
      refreshToken
      user {
        ${USER_FIELDS}
      }
    }
  }
`;

const LOGIN_MUTATION = `
  mutation Login($email: String!, $password: String!) {
    login(email: $email, password: $password) {
      accessToken
      refreshToken
      user {
        ${USER_FIELDS}
      }
    }
  }
`;

const ME_QUERY = `
  query Me {
    me {
      ${USER_FIELDS}
    }
  }
`;

const UPDATE_PROFILE_MUTATION = `
  mutation UpdateProfile($name: String, $profilePictureUrl: String) {
    updateProfile(name: $name, profilePictureUrl: $profilePictureUrl) {
      ${USER_FIELDS}
    }
  }
`;

const REQUEST_PHONE_OTP_MUTATION = `
  mutation RequestPhoneOtp($phone: String) {
    requestPhoneOtp(phone: $phone)
  }
`;

const VERIFY_PHONE_OTP_MUTATION = `
  mutation VerifyPhoneOtp($phone: String!, $otp: String!) {
    verifyPhoneOtp(phone: $phone, otp: $otp)
  }
`;

const LOGOUT_MUTATION = `
  mutation Logout {
    logout
  }
`;

/*const REQUEST_ACCOUNT_DELETION_MUTATION = `
  mutation RequestAccountDeletion($reason: String) {
    requestAccountDeletion(reason: $reason)
  }
`;*/

const DELETE_MY_ACCOUNT_MUTATION = `
  mutation DeleteMyAccount($password: String!, $reason: String) {
    deleteMyAccount(password: $password, reason: $reason)
  }
`;

const REQUEST_PASSWORD_RESET_MUTATION = `
  mutation RequestPasswordReset($email: String!) {
    requestPasswordReset(email: $email)
  }
`;

const RESET_PASSWORD_MUTATION = `
  mutation ResetPassword($email: String!, $otp: String!, $newPassword: String!) {
    resetPassword(email: $email, otp: $otp, newPassword: $newPassword)
  }
`;

export const authApi = {
  async supportedCities(): Promise<CityInfoItem[]> {
    const data = await graphqlRequest<{ supportedCities: CityInfoItem[] }>(
      SUPPORTED_CITIES_QUERY,
      undefined,
      { cacheKey: 'supportedCities' },
    );
    return data.supportedCities;
  },

  async register(input: RegisterInput): Promise<AuthPayload> {
    const data = await graphqlRequest<{ register: AuthPayload }, { input: RegisterInput }>(
      REGISTER_MUTATION,
      { input },
    );
    return data.register;
  },

  async login(email: string, password: string): Promise<AuthPayload> {
    const data = await graphqlRequest<{ login: AuthPayload }, { email: string; password: string }>(
      LOGIN_MUTATION,
      { email, password },
    );
    return data.login;
  },

  async me(options?: Pick<GraphQLRequestOptions, 'skipUnauthenticatedHandler'>): Promise<UserProfile> {
    const data = await graphqlRequest<{ me: UserProfile }>(ME_QUERY, undefined, {
      requiresAuth: true,
      skipUnauthenticatedHandler: options?.skipUnauthenticatedHandler,
      cacheKey: 'me',
    });
    return data.me;
  },

  async updateProfile(input: UpdateProfileInput): Promise<UserProfile> {
    const variables: UpdateProfileInput = {};
    if (input.name !== undefined) variables.name = input.name;
    if (input.profilePictureUrl !== undefined) variables.profilePictureUrl = input.profilePictureUrl;

    const data = await graphqlRequest<{ updateProfile: UserProfile }, UpdateProfileInput>(
      UPDATE_PROFILE_MUTATION,
      variables,
      { requiresAuth: true },
    );
    return data.updateProfile;
  },

  async requestPhoneOtp(phone?: string): Promise<boolean> {
    const variables = phone?.trim() ? { phone: phone.trim() } : {};
    const data = await graphqlRequest<{ requestPhoneOtp: boolean }, { phone?: string }>(
      REQUEST_PHONE_OTP_MUTATION,
      variables,
      { requiresAuth: true },
    );
    return data.requestPhoneOtp;
  },

  async verifyPhoneOtp(phone: string, otp: string): Promise<boolean> {
    const data = await graphqlRequest<{ verifyPhoneOtp: boolean }, { phone: string; otp: string }>(
      VERIFY_PHONE_OTP_MUTATION,
      { phone, otp },
      { requiresAuth: true },
    );
    return data.verifyPhoneOtp;
  },

  async logout(accessTokenOverride?: string): Promise<boolean> {
    const data = await graphqlRequest<{ logout: boolean }>(LOGOUT_MUTATION, undefined, {
      requiresAuth: true,
      skipUnauthenticatedHandler: true,
      accessTokenOverride,
    });
    return data.logout;
  },

  /*async requestAccountDeletion(reason?: string): Promise<boolean> {
    const variables = reason?.trim() ? { reason: reason.trim() } : {};
    const data = await graphqlRequest<{ requestAccountDeletion: boolean }, { reason?: string }>(
      REQUEST_ACCOUNT_DELETION_MUTATION,
      variables,
      { requiresAuth: true },
    );
    return data.requestAccountDeletion;
  },*/


  async requestPasswordReset(email: string): Promise<boolean> {
    const data = await graphqlRequest<{ requestPasswordReset: boolean }, { email: string }>(
      REQUEST_PASSWORD_RESET_MUTATION,
      { email },
    );
    return data.requestPasswordReset;
  },

  async resetPassword(email: string, otp: string, newPassword: string): Promise<boolean> {
    const data = await graphqlRequest<
      { resetPassword: boolean },
      { email: string; otp: string; newPassword: string }
    >(RESET_PASSWORD_MUTATION, { email, otp, newPassword });
    return data.resetPassword;
  },
  async deleteMyAccount(password: string, reason?: string): Promise<boolean> {
    const variables: { password: string; reason?: string } = { password };
    if (reason?.trim()) variables.reason = reason.trim();

    const data = await graphqlRequest<
      { deleteMyAccount: boolean },
      { password: string; reason?: string }
    >(DELETE_MY_ACCOUNT_MUTATION, variables, {
      requiresAuth: true,
      skipUnauthenticatedHandler: true,
    });
    return data.deleteMyAccount;
  },

};
