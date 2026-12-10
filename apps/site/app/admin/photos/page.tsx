/**
 * Site photographs (Phase 6, CMS-8). A Client Component throughout: the
 * staff token lives in `apiClient`'s module scope, which a Server Component
 * would share between visitors.
 */

import PhotosClient from "@kuyash/backoffice/photos/PhotosClient";

export default function AdminPhotosPage() {
  return <PhotosClient />;
}
