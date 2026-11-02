import { apiSlice } from "./apiSlice";
import { TimeCapsuleLetter } from "../data/types";

export interface CreateCapsuleRequest {
  childId: string;
  title: string;
  milestone: string;
  unlockDate: string;
  content: string;
  mediaUrl?: string | null;
  mediaKey?: string | null;
  mediaType?: "image" | "audio" | null;
}

export interface UpdateCapsuleRequest {
  id: string;
  title?: string;
  milestone?: string;
  unlockDate?: string;
  content?: string;
  mediaUrl?: string | null;
  mediaKey?: string | null;
  mediaType?: "image" | "audio" | null;
}

export const capsuleApiSlice = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getCapsules: builder.query<TimeCapsuleLetter[], string>({
      query: (childId) => `/capsule/child/${childId}`,
      transformResponse: (response: { data: TimeCapsuleLetter[] }) => response.data,
      providesTags: ["Capsule"],
    }),

    getCapsuleById: builder.query<TimeCapsuleLetter, string>({
      query: (id) => `/capsule/${id}`,
      transformResponse: (response: { data: TimeCapsuleLetter }) => response.data,
      providesTags: (_result, _error, id) => [{ type: "Capsule", id }],
    }),

    createCapsule: builder.mutation<TimeCapsuleLetter, CreateCapsuleRequest>({
      query: ({ childId, ...body }) => ({
        url: `/capsule/${childId}`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["Capsule"],
    }),

    updateCapsule: builder.mutation<TimeCapsuleLetter, UpdateCapsuleRequest>({
      query: ({ id, ...body }) => ({
        url: `/capsule/${id}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["Capsule"],
    }),

    deleteCapsule: builder.mutation<{ success: boolean }, string>({
      query: (id) => ({
        url: `/capsule/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Capsule"],
    }),
  }),
});

export const {
  useGetCapsulesQuery,
  useGetCapsuleByIdQuery,
  useCreateCapsuleMutation,
  useUpdateCapsuleMutation,
  useDeleteCapsuleMutation,
} = capsuleApiSlice;

