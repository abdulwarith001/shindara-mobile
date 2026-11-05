import { apiSlice } from "./apiSlice";
import { TokenManager } from "../services/TokenManager";
import { resetGlobalAuth, setAuthenticatedUser } from "./globalAuthSlice";

export const authApiSlice = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    register: builder.mutation<
      { user: any; accessToken: string; refreshToken: string },
      { name: string; email: string; password: string; roleLabel: string }
    >({
      query: (data) => ({
        url: "/user/register",
        method: "POST",
        body: data,
      }),
      transformResponse: (response: any) => response.data,
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          if (data?.accessToken && data?.refreshToken) {
            await TokenManager.saveTokens(data.accessToken, data.refreshToken);
            dispatch(setAuthenticatedUser({ user: data.user }));
          }
        } catch {}
      },
      invalidatesTags: ["User", "Session"],
    }),

    createSession: builder.mutation<
      { user: any; accessToken: string; refreshToken: string },
      { email: string; password: string; platform?: string }
    >({
      query: (data) => ({
        url: "/session/create",
        method: "POST",
        body: data,
      }),
      transformResponse: (response: any) => response.data,
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          if (data?.accessToken && data?.refreshToken) {
            await TokenManager.saveTokens(data.accessToken, data.refreshToken);
            dispatch(setAuthenticatedUser({ user: data.user }));
          }
        } catch {}
      },
      invalidatesTags: ["User", "Session"],
    }),

    deleteSession: builder.mutation<void, void>({
      query: () => ({
        url: "/session/delete",
        method: "DELETE",
      }),
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
        } catch {
          // Proceed with local logout even if server revocation encounters an error
        } finally {
          await TokenManager.clearAll();
          dispatch(resetGlobalAuth());
          dispatch(apiSlice.util.resetApiState());
        }
      },
    }),

    getCurrentUser: builder.query<{ user: any }, void>({
      query: () => ({
        url: "/user/me",
        method: "GET",
      }),
      transformResponse: (response: any) => response.data,
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          if (data?.user) {
            dispatch(setAuthenticatedUser({ user: data.user }));
          }
        } catch {}
      },
      providesTags: ["User"],
    }),

    updateProfile: builder.mutation<
      { user: any },
      { name?: string; roleLabel?: string; avatarUrl?: string; childId?: string }
    >({
      query: (data) => ({
        url: "/user/profile",
        method: "PATCH",
        body: data,
      }),
      transformResponse: (response: any) => response.data,
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          if (data?.user) {
            dispatch(setAuthenticatedUser({ user: data.user }));
          }
        } catch {}
      },
      invalidatesTags: ["User", "Child", "Memory", "Capsule"],
    }),
  }),
});

export const {
  useRegisterMutation,
  useCreateSessionMutation,
  useDeleteSessionMutation,
  useGetCurrentUserQuery,
  useLazyGetCurrentUserQuery,
  useUpdateProfileMutation,
} = authApiSlice;
