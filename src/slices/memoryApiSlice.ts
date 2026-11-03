import { apiSlice } from "./apiSlice";
import { MemoryNode, MomentItem, MomentKind } from "../data/types";

export interface CreateMemoryRequest {
  childId: string;
  title: string;
  description?: string;
  locationName?: string;
  occurredAt?: string;
  isFavorite?: boolean;
}

export interface MergeMemoriesRequest {
  sourceMemoryIds: string[];
  targetMemoryId: string;
  mergedTitle?: string;
  mergedDescription?: string;
}

export interface CreateMomentRequest {
  memoryId: string;
  kind: MomentKind;
  caption?: string;
  textBody?: string;
  verbatimQuote?: string;
  quoteContext?: string;
  audioDurationSeconds?: number;
  waveformPeaks?: number[];
  mediaKey?: string;
  mediaUrl?: string;
  mediaSizeBytes?: number;
  mediaMimeType?: string;
  mediaWidth?: number;
  mediaHeight?: number;
  occurredAt?: string;
}

export interface PaginatedMomentsResponse {
  items: MomentItem[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export interface PaginatedMemoriesResponse {
  items: MemoryNode[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export interface GetMemoriesParams {
  childId: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface GetMomentsParams {
  memoryId?: string;
  childId?: string;
  kind?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export const memoryApiSlice = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getPaginatedMoments: builder.query<PaginatedMomentsResponse, GetMomentsParams>({
      query: (params) => {
        const queryParams = new URLSearchParams();
        if (params.memoryId) queryParams.append("memoryId", params.memoryId);
        if (params.childId) queryParams.append("childId", params.childId);
        if (params.kind && params.kind !== "all") queryParams.append("kind", params.kind);
        if (params.search) queryParams.append("search", params.search);
        if (params.page) queryParams.append("page", String(params.page));
        if (params.limit) queryParams.append("limit", String(params.limit));

        return {
          url: `/memory/moments?${queryParams.toString()}`,
          method: "GET",
        };
      },
      transformResponse: (res: { data: PaginatedMomentsResponse }) => res.data,
      providesTags: (_res, _err, arg) => [
        { type: "Memory", id: arg.memoryId || "MOMENTS" },
      ],
    }),
    getMemories: builder.query<PaginatedMemoriesResponse, GetMemoriesParams>({
      query: ({ childId, search, page, limit }) => {
        const queryParams = new URLSearchParams();
        queryParams.append("childId", childId);
        if (search) queryParams.append("search", search);
        if (page) queryParams.append("page", String(page));
        if (limit) queryParams.append("limit", String(limit));

        return {
          url: `/memory?${queryParams.toString()}`,
          method: "GET",
        };
      },
      transformResponse: (res: { data: PaginatedMemoriesResponse }) => res.data,
      providesTags: (result) =>
        result?.items
          ? [
              ...result.items.map(({ _id }) => ({ type: "Memory" as const, id: _id })),
              { type: "Memory", id: "LIST" },
            ]
          : [{ type: "Memory", id: "LIST" }],
    }),

    getMemoryById: builder.query<MemoryNode, string>({
      query: (id) => ({
        url: `/memory/${id}`,
        method: "GET",
      }),
      transformResponse: (res: { data: MemoryNode }) => res.data,
      providesTags: (_res, _err, id) => [{ type: "Memory", id }],
    }),

    createMemory: builder.mutation<MemoryNode, CreateMemoryRequest>({
      query: (body) => ({
        url: "/memory",
        method: "POST",
        body,
      }),
      transformResponse: (res: { data: MemoryNode }) => res.data,
      invalidatesTags: [{ type: "Memory", id: "LIST" }],
    }),

    createMoment: builder.mutation<MomentItem, CreateMomentRequest>({
      query: ({ memoryId, ...body }) => ({
        url: `/memory/${memoryId}/moments`,
        method: "POST",
        body,
      }),
      transformResponse: (res: { data: MomentItem }) => res.data,
      invalidatesTags: (_res, _err, { memoryId }) => [
        { type: "Memory", id: memoryId },
        { type: "Memory", id: "LIST" },
      ],
    }),

    updateMemory: builder.mutation<
      MemoryNode,
      { id: string; body: Partial<Omit<CreateMemoryRequest, "childId">> }
    >({
      query: ({ id, body }) => ({
        url: `/memory/${id}`,
        method: "PATCH",
        body,
      }),
      transformResponse: (res: { data: MemoryNode }) => res.data,
      invalidatesTags: (_res, _err, { id }) => [
        { type: "Memory", id },
        { type: "Memory", id: "LIST" },
      ],
    }),

    deleteMemory: builder.mutation<{ success: boolean }, string>({
      query: (id) => ({
        url: `/memory/${id}`,
        method: "DELETE",
      }),
      transformResponse: (res: { data: { success: boolean } }) => res.data,
      invalidatesTags: [{ type: "Memory", id: "LIST" }],
    }),

    mergeMemories: builder.mutation<MemoryNode, MergeMemoriesRequest>({
      query: (body) => ({
        url: "/memory/merge",
        method: "POST",
        body,
      }),
      transformResponse: (res: { data: MemoryNode }) => res.data,
      invalidatesTags: [{ type: "Memory", id: "LIST" }],
    }),

    updateMoment: builder.mutation<
      MomentItem,
      {
        momentId: string;
        memoryId?: string;
        body: {
          caption?: string;
          textBody?: string;
          verbatimQuote?: string;
          quoteContext?: string;
          occurredAt?: string;
        };
      }
    >({
      query: ({ momentId, body }) => ({
        url: `/memory/moments/${momentId}`,
        method: "PATCH",
        body,
      }),
      transformResponse: (res: { data: MomentItem }) => res.data,
      invalidatesTags: (_res, _err, { memoryId }) => [
        { type: "Memory", id: "LIST" },
        ...(memoryId ? [{ type: "Memory" as const, id: memoryId }] : []),
      ],
    }),

    deleteMoment: builder.mutation<
      { success: boolean },
      { momentId: string; memoryId?: string }
    >({
      query: ({ momentId }) => ({
        url: `/memory/moments/${momentId}`,
        method: "DELETE",
      }),
      transformResponse: (res: { data: { success: boolean } }) => res.data,
      invalidatesTags: (_res, _err, { memoryId }) => [
        { type: "Memory", id: "LIST" },
        ...(memoryId ? [{ type: "Memory" as const, id: memoryId }] : []),
      ],
    }),
  }),
});

export const {
  useGetMemoriesQuery,
  useLazyGetMemoriesQuery,
  useGetMemoryByIdQuery,
  useGetPaginatedMomentsQuery,
  useLazyGetPaginatedMomentsQuery,
  useCreateMemoryMutation,
  useUpdateMemoryMutation,
  useCreateMomentMutation,
  useUpdateMomentMutation,
  useDeleteMemoryMutation,
  useDeleteMomentMutation,
  useMergeMemoriesMutation,
} = memoryApiSlice;

