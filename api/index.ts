import instance from "../lib/requests";
import type { ActivateCodeData, AIUsageStatsData, ApiResponse, BlogAssetData, BlogCommentData, BlogCommentListData, BlogCommentStatus, BlogLikeStateData, BlogPostData, BlogPostListData, BlogRevisionData, FeedbackCategory, FeedbackResponse, RoomData, FileDownloadData, FileUploadData, UploadUrlResponse, AdminUserData, ManagedFileData, SaveBlogPostRequest, SaveSlideRequest, SignBlogAssetRequest, SignSlideCoverUploadRequest, SignSlideDeckUploadRequest, SlideCoverUploadSignResponse, SlideData, SlideDeckUploadSignResponse, SlideUploadResponse, UserDangerActionData, UserDangerActionRequest, UserRole } from "../types/api";

export const logoutAPI = () => instance.get("/users/logout");

// post请求，有参数
export const loginAPI = (data: { username: string; password: string }) =>
  instance.post("/auth/login", data);

export const registerAPI = (data: { username: string; password: string; nickname: string; activeCode?: string }) =>
  instance.post("/users/register", data);

export const generateCodeAPI = (data: { username: string }): Promise<ApiResponse<ActivateCodeData>> =>
  instance.post("/users/activate-code", data);

export const userInfoAPI = () =>
  instance.get(`/users/me`);

export const adminUsersAPI = (): Promise<ApiResponse<AdminUserData[]>> =>
  instance.get("/admin/users");

export const updateUserRoleAPI = (id: number, role: UserRole) =>
  instance.post(`/admin/users/${id}/role`, { role });

export const updateUserStatusAPI = (id: number, canUse: boolean) =>
  instance.post(`/admin/users/${id}/status`, { can_use: canUse });

export const regenerateUserActivateCodeAPI = (id: number, data: UserDangerActionRequest): Promise<ApiResponse<UserDangerActionData>> =>
  instance.post(`/admin/users/${id}/activation-code`, data);

export const resetTestUserAPI = (id: number, data: UserDangerActionRequest): Promise<ApiResponse<UserDangerActionData>> =>
  instance.post(`/admin/users/${id}/reset-test`, data);

export const deleteTestUserAPI = (id: number, data: UserDangerActionRequest): Promise<ApiResponse<{ id: number; username: string }>> =>
  instance.delete(`/admin/users/${id}`, { data });

export type AIUsageStatsParams = {
  from?: string;
  to?: string;
};

const statsParams = (params: AIUsageStatsParams = {}) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value) search.set(key, value);
  });
  const query = search.toString();
  return query ? `?${query}` : "";
};

export const adminAIUsageStatsAPI = (params?: AIUsageStatsParams): Promise<ApiResponse<AIUsageStatsData>> =>
  instance.get(`/admin/aichat/stats${statsParams(params)}`);

export const blogPostsAPI = (query = ""): Promise<ApiResponse<BlogPostListData>> =>
  instance.get(`/blog/posts${query ? `?${query}` : ""}`);

export const blogPostAPI = (slug: string): Promise<ApiResponse<BlogPostData>> =>
  instance.get(`/blog/posts/${encodeURIComponent(slug)}`);

export const trackBlogViewAPI = (slug: string): Promise<ApiResponse<null>> =>
  instance.post(`/blog/posts/${encodeURIComponent(slug)}/view`);

export const blogLikeStateAPI = (slug: string): Promise<ApiResponse<BlogLikeStateData>> =>
  instance.get(`/blog/posts/${encodeURIComponent(slug)}/like`);

export const toggleBlogLikeAPI = (slug: string): Promise<ApiResponse<BlogLikeStateData>> =>
  instance.post(`/blog/posts/${encodeURIComponent(slug)}/like`);

export const blogCommentsAPI = (slug: string, page = 1, pageSize = 20): Promise<ApiResponse<BlogCommentListData>> =>
  instance.get(`/blog/posts/${encodeURIComponent(slug)}/comments`, { params: { page, pageSize } });

export const createBlogCommentAPI = (slug: string, content: string): Promise<ApiResponse<BlogCommentData>> =>
  instance.post(`/blog/posts/${encodeURIComponent(slug)}/comments`, { content });

export const adminBlogPostsAPI = (query = ""): Promise<ApiResponse<BlogPostListData>> =>
  instance.get(`/admin/blog/posts${query ? `?${query}` : ""}`);

export const createBlogPostAPI = (data: SaveBlogPostRequest): Promise<ApiResponse<BlogPostData>> =>
  instance.post("/admin/blog/posts", data);

export const saveBlogDraftAPI = (id: number, data: SaveBlogPostRequest): Promise<ApiResponse<BlogPostData>> =>
  instance.put(`/admin/blog/posts/${id}/draft`, data);

export const publishBlogPostAPI = (id: number): Promise<ApiResponse<BlogPostData>> =>
  instance.post(`/admin/blog/posts/${id}/publish`);

export const unpublishBlogPostAPI = (id: number): Promise<ApiResponse<null>> =>
  instance.post(`/admin/blog/posts/${id}/unpublish`);

export const archiveBlogPostAPI = (id: number): Promise<ApiResponse<null>> =>
  instance.post(`/admin/blog/posts/${id}/archive`);

export const setBlogPostPinnedAPI = (id: number, pinned: boolean): Promise<ApiResponse<null>> =>
  instance.post(`/admin/blog/posts/${id}/pin`, { pinned });

export const deleteBlogPostAPI = (id: number): Promise<ApiResponse<null>> =>
  instance.delete(`/admin/blog/posts/${id}`);

export const adminBlogRevisionsAPI = (id: number): Promise<ApiResponse<BlogRevisionData[]>> =>
  instance.get(`/admin/blog/posts/${id}/revisions`);

export const restoreBlogRevisionAPI = (id: number, revisionId: number): Promise<ApiResponse<BlogPostData>> =>
  instance.post(`/admin/blog/posts/${id}/revisions/${revisionId}/restore`);

export const signBlogAssetAPI = (data: SignBlogAssetRequest): Promise<ApiResponse<BlogAssetData>> =>
  instance.post("/admin/blog/assets/sign", data);

export const confirmBlogAssetAPI = (
  assetId: number,
  data: { width: number; height: number; alt: string }
): Promise<ApiResponse<BlogAssetData>> => instance.post(`/admin/blog/assets/${assetId}/confirm`, data);

export const adminBlogCommentsAPI = (status: BlogCommentStatus | "all", page = 1, pageSize = 20): Promise<ApiResponse<BlogCommentListData>> =>
  instance.get("/admin/blog/comments", { params: { status, page, pageSize } });

export const reviewBlogCommentAPI = (id: number, status: "approved" | "rejected"): Promise<ApiResponse<BlogCommentData>> =>
  instance.post(`/admin/blog/comments/${id}/review`, { status });


export const downloadFileAPI = (key: string): Promise<ApiResponse<FileDownloadData>> =>
  instance.get("/files/download", { params: { key } });

export const fileInfoAPI = (key: string): Promise<ApiResponse<FileUploadData>> =>
  instance.get("/files", { params: { key } });


export const deleteFileAPI = (key: string): Promise<ApiResponse<null>> =>
  instance.delete(`/files`, { data: { key: key } });

export const deleteFileByIdAPI = (id: number): Promise<ApiResponse<null>> =>
  instance.delete(`/files/${id}`);

export const uploadFileAPI = (data: {
  name: string;
  key?: string;
  maxDownload: number;
  requireConfirmation?: boolean;
}): Promise<ApiResponse<UploadUrlResponse>> => instance.post("/files", data);

export const confirmFileUploadAPI = (id: number): Promise<ApiResponse<null>> =>
  instance.post(`/files/${id}/confirm`);

export const myFilesAPI = (): Promise<ApiResponse<ManagedFileData[]>> =>
  instance.get("/files/mine");

export const adminFilesAPI = (): Promise<ApiResponse<ManagedFileData[]>> =>
  instance.get("/admin/files");

export const slidesAPI = (): Promise<ApiResponse<SlideData[]>> =>
  instance.get("/slides");

export const adminSlidesAPI = (): Promise<ApiResponse<SlideData[]>> =>
  instance.get("/admin/slides");

export const createSlideAPI = (data: SaveSlideRequest): Promise<ApiResponse<SlideData>> =>
  instance.post("/admin/slides", data);

export const updateSlideAPI = (databaseId: number, data: SaveSlideRequest): Promise<ApiResponse<SlideData>> =>
  instance.put(`/admin/slides/${databaseId}`, data);

export const deleteSlideAPI = (databaseId: number) =>
  instance.delete(`/admin/slides/${databaseId}`);

export const unlockSlideAPI = (id: string, password: string): Promise<ApiResponse<SlideData>> =>
  instance.post(`/slides/${id}/unlock`, { password });

export const uploadSlideDeckAPI = (data: FormData): Promise<ApiResponse<SlideUploadResponse>> =>
  instance.post("/admin/slides/upload-deck", data, {
    timeout: 120000,
  });

export const uploadSlideCoverAPI = (data: FormData): Promise<ApiResponse<SlideUploadResponse>> =>
  instance.post("/admin/slides/upload-cover", data, {
    timeout: 120000,
  });

export const signSlideDeckUploadAPI = (data: SignSlideDeckUploadRequest): Promise<ApiResponse<SlideDeckUploadSignResponse>> =>
  instance.post("/admin/slides/sign-deck-upload", data);

export const signSlideCoverUploadAPI = (data: SignSlideCoverUploadRequest): Promise<ApiResponse<SlideCoverUploadSignResponse>> =>
  instance.post("/admin/slides/sign-cover-upload", data);

export const allFeedbackCategoriesAPI = (): Promise<ApiResponse<FeedbackCategory[]>> =>
  instance.get('/feedback/categories')

export const saveFeedbackAPI = (data: {
  categoryId?: number;
  title: string;
  content: string;
  name: string;
  contact?: string;
}): Promise<ApiResponse<FeedbackResponse>> =>
  instance.post("/feedback", data);

export const getReplyAPI = (uuid: string) =>
  instance.get(`/feedback/reply?feedbackUuid=${uuid}`);

export const addReplyAPI = (data: { feedbackId: number; content: string }) =>
  instance.post("/feedback/reply", data);


export const getFeedbackAPI = (uuid: string) =>
  instance.get("/feedback?uuid=" + uuid);

export const notReadFeedbackAPI = () =>
  instance.get("/feedback/unread");

export const getProjectsNumAPI = () =>
  instance.get("/projects/num");

export const getProjectsAPI = (start: number, end: number, status: number, order: string) =>
  instance.get("/projects?start=" + start + "&end=" + end + "&status=" + status + "&order=" + order);

export const addProjectAPI = (data: { file_name: string; desc: string; link: string; date: string }) =>
  instance.post("/projects", data);

export const deleteProjectAPI = (id: number) =>
  instance.delete("/projects/" + id);

export const createRoomAPI = (): Promise<ApiResponse<RoomData>> =>
  instance.post("/rooms");

export const joinRoomAPI = (roomId: string): Promise<ApiResponse<RoomData>> =>
  instance.post(`/rooms/join/?roomId=${roomId}`);

// AI聊天接口，使用SSE
interface ChatMessage {
  event_type: string;
  data: string;
}

// 定义回调接口
export interface SSECallback {
  onMessage: (content: ChatMessage) => void;
  onFinished: () => void;
  onError: (error: Error) => void;
}

export interface AIChatRequest {
  message: string;
  conversation_id?: string;
}

const AI_VISITOR_ID_STORAGE_KEY = 'ai_visitor_id';
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
let volatileAIVisitorId: string | null = null;

const getAIVisitorId = () => {
  const createId = () => crypto.randomUUID();

  try {
    const storedId = localStorage.getItem(AI_VISITOR_ID_STORAGE_KEY);
    if (storedId && UUID_PATTERN.test(storedId)) {
      return storedId;
    }

    const visitorId = createId();
    localStorage.setItem(AI_VISITOR_ID_STORAGE_KEY, visitorId);
    return visitorId;
  } catch {
    // Keep one stable identity for this tab when storage is unavailable.
    volatileAIVisitorId ??= createId();
    return volatileAIVisitorId;
  }
};

export const aiChatAPI = async (request: AIChatRequest, callbacks: SSECallback, signal?: AbortSignal) => {
  const baseURL = process.env.NEXT_PUBLIC_API_BASE_URL || ''; // 确保有默认值
  const endpoint = `${baseURL}/aichat`;

  // 获取 Token (token外部传递)
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : '';
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-AI-Visitor-ID': getAIVisitorId(),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({ ...request }),
      signal,
    });

    const contentType = (response.headers.get('content-type') || '').toLowerCase();

    // 非 2xx 的响应：尽量读取服务端错误信息并抛出
    if (!response.ok) {
      try {
        if (contentType.includes('application/json')) {
          const errJson = await response.json();
          const msg = errJson?.message || errJson?.error || JSON.stringify(errJson);
          throw new Error(`HTTP ${response.status}: ${msg}`);
        } else {
          const errText = await response.text();
          throw new Error(`HTTP ${response.status}: ${errText || response.statusText}`);
        }
      } catch {
        // 如果解析失败，回退到通用错误
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
    }

    // 2xx 但非 SSE 的普通 JSON 响应：当作错误处理，避免前端卡死
    if (!contentType.includes('text/event-stream')) {
      try {
        const data = await response.json();
        const msg = data?.message || data?.error || (data?.code ? `code=${data.code}` : '') || '非SSE响应';
        // 直接走错误回调，让上层展示错误信息
        callbacks.onError(new Error(msg));
        return;
      } catch {
        // 不是 JSON，就读取文本并抛错
        const text = await response.text();
        callbacks.onError(new Error(text || '非SSE响应且内容不可解析'));
        return;
      }
    }

    if (!response.body) {
      throw new Error('ReadableStream not supported in this browser.');
    }

    // 3. 解析 SSE 响应流
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      // 将二进制流解码为文本
      const chunk = decoder.decode(value, { stream: true });
      buffer += chunk;

      const lines = buffer.split('\n');
      // 保留最后一行（因为它可能是不完整的，等待下一次循环拼接）
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmedLine = line.trim();
        // 过滤掉空行、注释行、id 行、event 行，只处理 data 行
        if (!trimmedLine || !line.startsWith('data:')) {
          continue;
        }

        const dataStr = line.replace('data:', '').trim();

        try {
          const data = JSON.parse(dataStr);
          console.debug('Received SSE JSON content:', data);
          callbacks.onMessage(data);
        } catch (e) {
          // 如果JSON解析失败，直接使用原始文本
          console.warn('JSON parse failed, using raw text:', e, 'Data:', dataStr);
          if (dataStr && typeof dataStr === 'string') {
            console.debug('Received SSE raw text:', dataStr);
            callbacks.onMessage({ event_type: 'message', data: dataStr });
          }
        }

      }
    }

    // 循环结束，任务完成
    callbacks.onFinished();

  } catch (error) {
    callbacks.onError(error as Error);
  }
};
