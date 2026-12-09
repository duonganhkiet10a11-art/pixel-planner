import { useEffect, useRef, useState, type DragEvent } from 'react';
import { apiFetch } from '../lib/api';
import type { ParsedAttachment } from '../types/models';

const DOC_REGEX = /\.(docx|xlsx|xls|csv)$/i;
const IMAGE_REGEX = /\.(png|jpe?g|webp)$/i;

export function useChatAttachment({
  activeSessionId,
  disabled,
}: {
  activeSessionId: string | null;
  disabled: boolean;
}) {
  const [pendingAttachment, setPendingAttachment] = useState<ParsedAttachment | null>(null);
  const [isParsingFile, setIsParsingFile] = useState(false);
  const [parsingFileName, setParsingFileName] = useState<string | null>(null);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [isDragActive, setIsDragActive] = useState(false);
  const dragDepthRef = useRef(0);

  useEffect(() => {
    setPendingAttachment(null);
    setAttachmentError(null);
  }, [activeSessionId]);

  const processSelectedFile = async (file: File) => {
    if (disabled || isParsingFile) return;
    const isDoc = DOC_REGEX.test(file.name);
    const isImg = IMAGE_REGEX.test(file.name) || file.type.startsWith('image/');
    if (!isDoc && !isImg) {
      setAttachmentError('Chỉ hỗ trợ Word (.docx), Excel/CSV (.xlsx, .csv) hoặc ảnh (.png, .jpg, .webp).');
      return;
    }
    const maxBytes = isImg ? 8 * 1024 * 1024 : 5 * 1024 * 1024;
    if (file.size > maxBytes) {
      setAttachmentError(`Tệp vượt quá giới hạn tối đa ${isImg ? '8MB' : '5MB'}.`);
      return;
    }

    setAttachmentError(null);
    setParsingFileName(file.name || 'ảnh thời khóa biểu');
    setIsParsingFile(true);
    try {
      const formData = new FormData();
      if (isImg) {
        formData.append('image', file);
        const res = await apiFetch('/api/ai/vision-parse', { method: 'POST', body: formData });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          modelUsed?: string | null;
          markdown?: string;
          suggestedTasks?: Array<{ title: string; startTime?: string }>;
          error?: string;
        };
        if (!res.ok) {
          setPendingAttachment(null);
          setAttachmentError(data.error || 'Không thể phân tích ảnh cục bộ.');
          return;
        }
        const taskCount = Array.isArray(data.suggestedTasks) ? data.suggestedTasks.length : 0;
        setPendingAttachment({
          fileName: file.name || `schedule-${Date.now()}.png`,
          fileType: 'image',
          fileSize: file.size,
          previewSummary: data.ok
            ? `Local Vision · ${data.modelUsed}${taskCount > 0 ? ` · ${taskCount} việc` : ''}`
            : 'Local Vision chưa bật model',
          extractedContext: data.markdown || 'Đã đọc ảnh đính kèm.',
        });
        return;
      }

      formData.append('file', file);
      const res = await apiFetch('/api/chat/parse-attachment', { method: 'POST', body: formData });
      const data = (await res.json().catch(() => ({}))) as Partial<ParsedAttachment> & { error?: string };
      if (!res.ok) {
        setPendingAttachment(null);
        setAttachmentError(data.error || 'Không thể đọc tệp đính kèm.');
        return;
      }
      setPendingAttachment(data as ParsedAttachment);
    } catch {
      setAttachmentError('Lỗi kết nối khi xử lý tệp cục bộ.');
    } finally {
      setIsParsingFile(false);
      setParsingFileName(null);
    }
  };

  const clearAttachment = () => {
    setPendingAttachment(null);
    setAttachmentError(null);
  };

  const handleDragEnter = (e: DragEvent<HTMLDivElement>) => {
    if (!Array.from(e.dataTransfer?.types ?? []).includes('Files')) return;
    e.preventDefault();
    dragDepthRef.current += 1;
    setIsDragActive(true);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    if (!Array.from(e.dataTransfer?.types ?? []).includes('Files')) return;
    e.preventDefault();
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setIsDragActive(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragDepthRef.current = 0;
    setIsDragActive(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) void processSelectedFile(file);
  };

  return {
    pendingAttachment,
    isParsingFile,
    parsingFileName,
    attachmentError,
    isDragActive,
    processSelectedFile,
    clearAttachment,
    dragHandlers: {
      onDragEnter: handleDragEnter,
      onDragOver: handleDragOver,
      onDragLeave: handleDragLeave,
      onDrop: handleDrop,
    },
  };
}
