// reportGroupApi.ts
import type { ReportGroup } from './useReportGroupColumns.tsx';
import { axiosInstance } from '../../api/axiosInstance.ts';

export const fetchReportGroups = async (): Promise<ReportGroup[]> => {
    const response = await axiosInstance.get('/reports/report_groups');
    return response.data ?? [];
};

export const updateReportGroup = async ({
    id,
    data,
}: {
    id: number;
    data: Partial<ReportGroup>;
}): Promise<ReportGroup> => {
    const response = await axiosInstance.patch(
        `/reports/report_groups?report_group_id=${id}`,
        data,
    );
    return response.data;
};

export const deleteReportGroup = async (id: number): Promise<void> => {
    await axiosInstance.delete(`/reports/report_groups?report_group_id=${id}`);
};
