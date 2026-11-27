import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Eye, Download, FileText, Loader2, AlertCircle, X, ExternalLink } from 'lucide-react';
import { fetchBlob, errorMessage } from '../../services/apiClient';

/**
 * Preview inline untuk lampiran bukti terproteksi (gambar / PDF)
 * yang mengambil file menggunakan Authorization Bearer token via fetchBlob.
 */
export function AuthenticatedBuktiPreview({
    url,
    alt = 'Lampiran Bukti',
    imageStyle,
    containerStyle,
}) {
    const [state, setState] = useState({
        loading: Boolean(url),
        error: null,
        objectUrl: null,
        mimeType: '',
        filename: 'lampiran-bukti',
    });
    const [retryKey, setRetryKey] = useState(0);

    useEffect(() => {
        if (!url) {
            setState({
                loading: false,
                error: null,
                objectUrl: null,
                mimeType: '',
                filename: 'lampiran-bukti',
            });
            return undefined;
        }

        const controller = new AbortController();
        let activeObjectUrl = null;

        setState((prev) => ({
            ...prev,
            loading: true,
            error: null,
            objectUrl: null,
        }));

        fetchBlob(url, {
            signal: controller.signal,
            accept: 'image/*,application/pdf,*/*',
        })
            .then(({ blob, mimeType, filename }) => {
                if (controller.signal.aborted) return;
                activeObjectUrl = URL.createObjectURL(blob);
                setState({
                    loading: false,
                    error: null,
                    objectUrl: activeObjectUrl,
                    mimeType: mimeType || blob.type || '',
                    filename: filename || 'lampiran-bukti',
                });
            })
            .catch((err) => {
                if (controller.signal.aborted) return;
                setState({
                    loading: false,
                    error: err,
                    objectUrl: null,
                    mimeType: '',
                    filename: 'lampiran-bukti',
                });
            });

        return () => {
            controller.abort();
            if (activeObjectUrl) {
                URL.revokeObjectURL(activeObjectUrl);
            }
        };
    }, [url, retryKey]);

    if (!url) {
        return (
            <div style={{ fontSize: '12px', color: '#64748b', ...containerStyle }}>
                Tidak ada lampiran bukti.
            </div>
        );
    }

    if (state.loading) {
        return (
            <div
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '16px',
                    borderRadius: '10px',
                    border: '1px solid #e2e8f0',
                    backgroundColor: '#f8fafc',
                    color: '#475569',
                    fontSize: '12.5px',
                    ...containerStyle,
                }}
            >
                <Loader2 size={16} className="spin" />
                <span>Memuat lampiran bukti...</span>
            </div>
        );
    }

    if (state.error) {
        return (
            <div
                style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                    padding: '12px 14px',
                    borderRadius: '10px',
                    border: '1px solid #fecaca',
                    backgroundColor: '#fef2f2',
                    color: '#991b1b',
                    fontSize: '12.5px',
                    ...containerStyle,
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600 }}>
                    <AlertCircle size={15} />
                    <span>Gagal memuat lampiran bukti</span>
                </div>
                <span style={{ fontSize: '12px', color: '#b91c1c' }}>
                    {errorMessage(state.error)}
                </span>
                <div>
                    <button
                        type="button"
                        onClick={() => setRetryKey((k) => k + 1)}
                        style={{
                            padding: '4px 10px',
                            borderRadius: '6px',
                            border: '1px solid #fca5a5',
                            backgroundColor: '#ffffff',
                            color: '#991b1b',
                            fontSize: '12px',
                            fontWeight: 600,
                            cursor: 'pointer',
                        }}
                    >
                        Coba Lagi
                    </button>
                </div>
            </div>
        );
    }

    if (!state.objectUrl) return null;

    const isImage = state.mimeType.startsWith('image/');
    const isPdf = state.mimeType === 'application/pdf';

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', ...containerStyle }}>
            {isImage ? (
                <img
                    src={state.objectUrl}
                    alt={alt}
                    style={{
                        width: '100%',
                        maxHeight: '320px',
                        objectFit: 'contain',
                        borderRadius: '10px',
                        border: '1px solid #e2e8f0',
                        backgroundColor: '#f8fafc',
                        ...imageStyle,
                    }}
                />
            ) : (
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px',
                        padding: '12px 14px',
                        borderRadius: '10px',
                        border: '1px solid #e2e8f0',
                        backgroundColor: '#f8fafc',
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                        <FileText size={18} color="#008eaa" />
                        <span
                            style={{
                                fontSize: '12.5px',
                                fontWeight: 600,
                                color: '#0f172a',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                            }}
                        >
                            {state.filename} {isPdf ? '(PDF)' : ''}
                        </span>
                    </div>
                </div>
            )}

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <a
                    href={state.objectUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        fontSize: '12px',
                        fontWeight: 600,
                        color: '#008eaa',
                        textDecoration: 'none',
                    }}
                >
                    <ExternalLink size={13} />
                    <span>Buka di Tab Baru</span>
                </a>
                <a
                    href={state.objectUrl}
                    download={state.filename}
                    style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        fontSize: '12px',
                        fontWeight: 600,
                        color: '#475569',
                        textDecoration: 'none',
                    }}
                >
                    <Download size={13} />
                    <span>Unduh Lampiran</span>
                </a>
            </div>
        </div>
    );
}

/**
 * Tombol ringkas untuk tabel/daftar yang membuka modal preview bukti terautentikasi.
 */
export function AuthenticatedBuktiButton({
    url,
    label = 'Lihat Bukti',
    title = 'Preview Lampiran Bukti',
    className = '',
    style = {},
}) {
    const [open, setOpen] = useState(false);

    const handleClose = useCallback(() => {
        setOpen(false);
    }, []);

    if (!url) return null;

    return (
        <>
            <button
                type="button"
                className={className}
                onClick={(e) => {
                    e.stopPropagation();
                    setOpen(true);
                }}
                style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    color: '#008eaa',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    ...style,
                }}
            >
                <Eye size={13} />
                <span>{label}</span>
            </button>

            {open && createPortal(
                <div
                    className="admin-modal-overlay"
                    style={{ zIndex: 10000 }}
                    onClick={handleClose}
                >
                    <div
                        className="admin-modal-dialog"
                        style={{ maxWidth: '560px' }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="admin-modal-header">
                            <h2 className="admin-modal-title">{title}</h2>
                            <button
                                type="button"
                                className="admin-modal-close"
                                onClick={handleClose}
                                aria-label="Tutup preview"
                            >
                                <X size={20} />
                            </button>
                        </div>
                        <div className="admin-modal-body">
                            <AuthenticatedBuktiPreview url={url} alt={title} />
                        </div>
                        <div className="admin-modal-footer">
                            <button
                                type="button"
                                className="btn-outline-cancel"
                                onClick={handleClose}
                            >
                                Tutup
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </>
    );
}
