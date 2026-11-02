import { apiSlice } from "./apiSlice";

export interface ExportJob {
  _id: string;
  childId: string;
  requestedBy: string;
  status: "pending" | "processing" | "completed" | "failed";
  progress: number;
  progressStage: string;
  totalMemories: number;
  totalMoments: number;
  totalMediaFiles: number;
  zipFileName: string;
  r2Key?: string | null;
  downloadUrl?: string | null;
  fileSizeBytes?: number;
  errorMessage?: string | null;
  completedAt?: string | null;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
}

export const exportApiSlice = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getExportStatus: builder.query<
      { success: boolean; data: ExportJob | null },
      string
    >({
      query: (childId) => ({
        url: `/export/${childId}/status`,
        method: "GET",
      }),
      providesTags: (result, error, childId) => [{ type: "Export", id: childId }],
    }),
    requestExport: builder.mutation<
      { success: boolean; message: string; data: ExportJob },
      string
    >({
      query: (childId) => ({
        url: `/export/${childId}`,
        method: "POST",
      }),
      invalidatesTags: (result, error, childId) => [
        { type: "Export", id: childId },
      ],
    }),
  }),
});

export const { useGetExportStatusQuery, useRequestExportMutation } =
  exportApiSlice;

