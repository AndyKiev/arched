import { axiosInstance } from '../../api/axiosInstance.ts';

export const linkReportGroup = async (data: {
    report_group_id: number;
    access_group_id: number;
}): Promise<void> => {
    await axiosInstance.post('/auth/report_access_group', data);
};

export const unlinkReportGroup = async (reportAccessGroupId: number): Promise<void> => {
    await axiosInstance.delete(
        `/auth/report_access_group?report_access_group_id=${reportAccessGroupId}`,
    );
};
 