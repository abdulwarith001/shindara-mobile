import { apiSlice } from "./apiSlice";
import { ChildGender, ChildProfile, RelationshipType } from "../data/types";
import { setActiveChild } from "./globalAuthSlice";

export interface CreateChildPayload {
  firstName: string;
  relationshipType?: RelationshipType;
  gender: ChildGender;
  birthDate: {
    year: number;
    monthIndex: number;
    day: number;
    isoDate: string;
  };
  coverVolumeTitle?: string;
  avatarUri?: string;
}

export interface UpdateChildPayload {
  id: string;
  firstName?: string;
  relationshipType?: RelationshipType;
  gender?: ChildGender;
  birthDate?: {
    year: number;
    monthIndex: number;
    day: number;
    isoDate: string;
  };
  coverVolumeTitle?: string;
  avatarUri?: string;
}

export const childApiSlice = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getChildren: builder.query<ChildProfile[], void>({
      query: () => ({
        url: "/child",
        method: "GET",
      }),
      transformResponse: (response: { data: { children: ChildProfile[] } }) => {
        return response?.data?.children || [];
      },
      providesTags: (result) =>
        result
          ? [
              ...result.map(({ _id }) => ({ type: "Child" as const, id: _id })),
              { type: "Child", id: "LIST" },
            ]
          : [{ type: "Child", id: "LIST" }],
    }),

    getChildById: builder.query<ChildProfile, string>({
      query: (id) => ({
        url: `/child/${id}`,
        method: "GET",
      }),
      transformResponse: (response: { data: { child: ChildProfile } }) => {
        return response.data.child;
      },
      providesTags: (_result, _error, id) => [{ type: "Child", id }],
    }),

    createChild: builder.mutation<ChildProfile, CreateChildPayload>({
      query: (data) => ({
        url: "/child",
        method: "POST",
        body: data,
      }),
      transformResponse: (response: { data: { child: ChildProfile } }) => {
        return response.data.child;
      },
      async onQueryStarted(_, { dispatch, queryFulfilled, getState }) {
        try {
          const { data: newChild } = await queryFulfilled;
          const state = getState() as any;
          if (!state?.globalAuth?.activeChild && newChild) {
            dispatch(setActiveChild(newChild));
          }
        } catch {}
      },
      invalidatesTags: [{ type: "Child", id: "LIST" }],
    }),

    updateChild: builder.mutation<ChildProfile, UpdateChildPayload>({
      query: ({ id, ...patch }) => ({
        url: `/child/${id}`,
        method: "PATCH",
        body: patch,
      }),
      transformResponse: (response: { data: { child: ChildProfile } }) => {
        return response.data.child;
      },
      async onQueryStarted({ id }, { dispatch, queryFulfilled, getState }) {
        try {
          const { data: updatedChild } = await queryFulfilled;
          const state = getState() as any;
          if (state?.globalAuth?.activeChild?._id === id) {
            dispatch(setActiveChild(updatedChild));
          }
        } catch {}
      },
      invalidatesTags: (_result, _error, { id }) => [
        { type: "Child", id },
        { type: "Child", id: "LIST" },
      ],
    }),

    deleteChild: builder.mutation<boolean, string>({
      query: (id) => ({
        url: `/child/${id}`,
        method: "DELETE",
      }),
      transformResponse: () => true,
      async onQueryStarted(id, { dispatch, queryFulfilled, getState }) {
        try {
          await queryFulfilled;
          const state = getState() as any;
          if (state?.globalAuth?.activeChild?._id === id) {
            dispatch(setActiveChild(null));
          }
        } catch {}
      },
      invalidatesTags: [{ type: "Child", id: "LIST" }],
    }),
  }),
});

export const {
  useGetChildrenQuery,
  useGetChildByIdQuery,
  useCreateChildMutation,
  useUpdateChildMutation,
  useDeleteChildMutation,
} = childApiSlice;

