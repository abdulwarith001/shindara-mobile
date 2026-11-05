import { apiSlice } from "./apiSlice";
import { TokenManager } from "../services/TokenManager";
import { setActiveChild, setAuthenticatedUser } from "./globalAuthSlice";
import { RelationshipType } from "../data/types";

export interface InviteLookupResponse {
  code: string;
  inviterName: string;
  inviterRole: string;
  childName: string;
  childBirthYear: number;
  role: "Co-Parent" | "Family" | "Contributor" | "Viewer" | "Beneficiary";
  relationshipType?: RelationshipType;
  targetGender?: string;
  suggestedRoleLabel?: string;
  status: "pending" | "claimed" | "declined" | "expired";
  expiresAt: string;
}

export const inviteApiSlice = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    lookupInvite: builder.query<InviteLookupResponse, string>({
      query: (code) => ({
        url: `/invite/lookup/${encodeURIComponent(code.trim().toUpperCase())}`,
        method: "GET",
      }),
      transformResponse: (response: any) => response.data?.invite,
      providesTags: (_result, _error, code) => [{ type: "Invite", id: code }],
    }),

    getPendingInvites: builder.query<any[], void>({
      query: () => ({
        url: "/invite/pending",
        method: "GET",
      }),
      transformResponse: (response: any) => response.data?.invites || [],
      providesTags: ["Invite"],
    }),

    claimInviteNewUser: builder.mutation<
      { user: any; invite: any; child?: any; accessToken: string; refreshToken: string },
      { code: string; name: string; email: string; password: string; roleLabel: string }
    >({
      query: (data) => ({
        url: "/invite/claim/new-user",
        method: "POST",
        body: data,
      }),
      transformResponse: (response: any) => response.data,
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          if (data?.accessToken && data?.refreshToken) {
            await TokenManager.saveTokens(data.accessToken, data.refreshToken);
            dispatch(
              setAuthenticatedUser({
                user: data.user,
                activeChild: data.child || null,
              })
            );
          }
        } catch {}
      },
      invalidatesTags: ["Invite", "User", "Child"],
    }),

    claimInviteExisting: builder.mutation<
      { invite: any; child?: any },
      { code: string; roleLabel?: string }
    >({
      query: (data) => ({
        url: "/invite/claim/existing",
        method: "POST",
        body: data,
      }),
      transformResponse: (response: any) => response.data,
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          if (data?.child) {
            dispatch(setActiveChild(data.child));
          }
        } catch {}
      },
      invalidatesTags: ["Invite", "Child"],
    }),

    declineInvite: builder.mutation<
      { code: string; childName: string; status: string },
      { code: string }
    >({
      query: (data) => ({
        url: "/invite/decline",
        method: "POST",
        body: data,
      }),
      transformResponse: (response: any) => response.data,
      invalidatesTags: ["Invite"],
    }),

    cancelInvite: builder.mutation<
      { invite: any },
      { code: string }
    >({
      query: (data) => ({
        url: "/invite/cancel",
        method: "POST",
        body: data,
      }),
      transformResponse: (response: any) => response.data,
      invalidatesTags: ["Invite"],
    }),

    generateInvite: builder.mutation<
      { invite: any },
      { childIds: string[]; childName: string; childBirthYear?: number; role: "Co-Parent" | "Family" }
    >({
      query: (data) => ({
        url: "/invite/generate",
        method: "POST",
        body: data,
      }),
      transformResponse: (response: any) => response.data,
      invalidatesTags: ["Invite"],
    }),
  }),
});

export const {
  useLookupInviteQuery,
  useLazyLookupInviteQuery,
  useGetPendingInvitesQuery,
  useClaimInviteNewUserMutation,
  useClaimInviteExistingMutation,
  useDeclineInviteMutation,
  useCancelInviteMutation,
  useGenerateInviteMutation,
} = inviteApiSlice;
