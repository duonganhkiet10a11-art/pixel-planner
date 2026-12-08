import { useEffect, useRef, useState, type DragEvent } from 'react';
import { apiFetch } from '../lib/api';
import type { ParsedAttachment } from '../types/models';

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
    if (!/\.(docx|xlsx|xls|csv)$/i.test(file.name)) {
      setAttachmentError('Chỉ hỗ trợ tệp Word (.docx) hoặc Excel/CSV (.xlsx, .xls, .csv).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setAttachmentError('Tệp vượt quá giới hạn tối đa 5MB.');
      return;
    }
    setAttachmentError(null);
    setParsingFileName(file.name);
    setIsParsingFile(true);
    try {
      const formData = new FormData();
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
      setAttachmentError('Lỗi kết nối khi tải tệp lên máy chủ.');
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
