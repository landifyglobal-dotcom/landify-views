export const importWizardRouter = {
  api: {
    locationData: '/api/location-data',
    dgnImport: '/api/dgn/import',
    myUploads: '/api/controller-gis/upload-data/my-uploads',
    myItemFileUploads: '/api/controller-gis/upload-data/my-item-file-uploads',
    fileUploadDelete: (fileUploadId: number) =>
      `/api/controller-gis/upload-data/${encodeURIComponent(String(fileUploadId))}`,
    itemFileUploadDelete: (itemFileUploadId: number) =>
      `/api/controller-gis/upload-data/item-file-uploads/${encodeURIComponent(String(itemFileUploadId))}`,
    fileUploadDownload: (fileUploadId: number) =>
      `/api/controller-gis/upload-data/${encodeURIComponent(String(fileUploadId))}/download`,
  },
} as const;

export function buildLocationDataQuery(
  mode: 'old' | 'new',
  type: 'province' | 'district' | 'ward',
  parentId?: string,
) {
  const params = new URLSearchParams({ mode, type });
  if (parentId) params.set('parentId', parentId);
  return `${importWizardRouter.api.locationData}?${params.toString()}`;
}
