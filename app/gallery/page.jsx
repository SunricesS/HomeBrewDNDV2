'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Search, Copy, Check, ArrowLeft, Upload, Image as ImageIcon, Eye, ExternalLink, RefreshCw } from 'lucide-react';

export default function GalleryPage() {
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [toastMessage, setToastMessage] = useState('');
  const [previewImage, setPreviewImage] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadName, setUploadName] = useState('');
  const [showUploadModal, setShowUploadModal] = useState(false);

  useEffect(() => {
    fetchImages();
  }, []);

  const fetchImages = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/gallery-images');
      if (res.ok) {
        const data = await res.json();
        setImages(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error('Failed to load gallery images:', err);
    } finally {
      setLoading(false);
    }
  };

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage('');
    }, 2800);
  };

  const copyToClipboard = (url) => {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(url).then(() => {
        showToast('Image URL copied to clipboard!');
      }).catch(() => {
        fallbackCopy(url);
      });
    } else {
      fallbackCopy(url);
    }
  };

  const fallbackCopy = (text) => {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try {
      document.execCommand('copy');
      showToast('Image URL copied to clipboard!');
    } catch (err) {
      prompt('URL:', text);
    }
    document.body.removeChild(ta);
  };

  const handleUploadFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async () => {
      const base64Data = reader.result;
      setUploading(true);
      try {
        const payload = {
          image: base64Data,
          name: uploadName.trim() || file.name.replace(/\.[^/.]+$/, '')
        };

        const res = await fetch('/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        if (res.ok) {
          const data = await res.json();
          showToast('Image uploaded successfully!');
          setShowUploadModal(false);
          setUploadName('');
          fetchImages();
        } else {
          alert('Upload failed.');
        }
      } catch (err) {
        console.error('Upload error:', err);
        alert('An error occurred during upload.');
      } finally {
        setUploading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const filteredImages = images.filter((img) =>
    (img.name || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[#0D1017] text-[#E6E9F0] flex flex-col justify-between selection:bg-[#D4A853]/25">
      
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-5 py-3 rounded-xl bg-[#D4A853] text-[#0D1017] font-medium text-sm shadow-2xl shadow-[#0D1017]/80 border border-[#E6C278] animate-bounce">
          <Check className="w-4 h-4" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Header */}
      <header className="sticky top-0 z-30 w-full px-6 py-4 flex items-center justify-between border-b border-slate-200/[0.12] bg-[#131822]/95 ">
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#1B2230] hover:bg-[#242D40] text-[#C2C9D6] hover:text-[#E6C278] border border-slate-200/[0.14] text-xs font-semibold transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Home / Lobby</span>
          </Link>
          <div className="h-4 w-px bg-[#D4A853]/[0.18]" />
          <div className="flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-[#D4A853]" />
            <h1 className="font-cinzel text-lg sm:text-xl font-bold text-[#E6C278]">
              Map &amp; Image Gallery
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowUploadModal(true)}
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#D4A853] to-[#B58B3B] hover:from-[#E6C278] hover:to-[#D4A853] text-[#0D1017] font-cinzel font-bold text-xs tracking-wide shadow-lg shadow-[#0D1017]/50 transition"
          >
            <Upload className="w-4 h-4" />
            <span>Upload Image</span>
          </button>
          <Link
            href="/game"
            className="px-3.5 py-1.5 rounded-xl bg-[#242D40] hover:bg-[#2E3951] text-[#E6C278] border border-[#D4A853]/30 font-cinzel text-xs font-bold transition"
          >
            Back to Game ⚔️
          </Link>
        </div>
      </header>

      {/* Main Gallery Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        
        {/* Search & Meta Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-8">
          <div className="relative w-full sm:max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9AA4B8]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by image name..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#1B2230] border border-slate-200/[0.14] text-[#E6E9F0] placeholder-[#68738A] focus:outline-none focus:border-[#D4A853] text-sm shadow-inner"
            />
          </div>
          <div className="flex items-center gap-3 text-xs text-[#9AA4B8] font-sans">
            <span>Total: <strong className="text-[#D4A853]">{images.length}</strong> images</span>
            <button
              onClick={fetchImages}
              className="p-1.5 rounded-lg bg-[#1B2230] hover:bg-[#242D40] text-[#9AA4B8] hover:text-[#E6C278] border border-slate-200/10 transition"
              title="Refresh"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Gallery Grid */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3 text-[#9AA4B8]">
            <RefreshCw className="w-7 h-7 animate-spin text-[#D4A853]" />
            <p className="text-sm font-sans">Loading saved maps and images...</p>
          </div>
        ) : filteredImages.length === 0 ? (
          <div className="text-center py-24 bg-[#131822] rounded-2xl border border-dashed border-slate-200/[0.12]">
            <ImageIcon className="w-12 h-12 text-[#68738A] mx-auto mb-3" />
            <p className="text-[#9AA4B8] text-sm mb-4">No images match your search.</p>
            <button
              onClick={() => setShowUploadModal(true)}
              className="px-4 py-2 rounded-xl bg-[#D4A853]/[0.14] text-[#E6C278] border border-[#D4A853]/[0.38] text-xs font-semibold hover:bg-[#D4A853]/[0.24] transition"
            >
              Upload New Image
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {filteredImages.map((img) => (
              <div
                key={img.id}
                className="group relative flex flex-col justify-between overflow-hidden rounded-xl bg-[#1B2230] border border-slate-200/[0.12] hover:border-[#D4A853]/75 shadow-lg hover:shadow-[#0D1017]/60 transition-all duration-300"
              >
                {/* Image Container */}
                <div
                  onClick={() => copyToClipboard(img.url)}
                  className="relative aspect-square w-full overflow-hidden bg-[#1B2230] cursor-pointer"
                  title="Click to copy URL"
                >
                  <img
                    src={img.url}
                    alt={img.name || 'Gallery Image'}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-[#131822]/95 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2 p-2">
                    <span className="px-2.5 py-1 rounded-lg bg-[#D4A853] text-[#0D1017] text-[11px] font-bold shadow flex items-center gap-1">
                      <Copy className="w-3 h-3" /> Copy URL
                    </span>
                  </div>
                </div>

                {/* Info Bar */}
                <div className="p-2.5 bg-[#131822] border-t border-slate-200/10 flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#C2C9D6] truncate" title={img.name}>
                    {img.name || 'Unnamed Image'}
                  </span>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setPreviewImage(img);
                      }}
                      className="p-1 rounded text-[#9AA4B8] hover:text-[#E6C278] hover:bg-[#242D40] transition"
                      title="Preview"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <a
                      href={img.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1 rounded text-[#9AA4B8] hover:text-[#E6C278] hover:bg-[#242D40] transition"
                      title="Open Direct Link"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

      </main>

      {/* Image Preview Modal */}
      {previewImage && (
        <div
          onClick={() => setPreviewImage(null)}
          className="fixed inset-0 z-50 bg-[#0D1017]/[0.85] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-4xl max-h-[90vh] bg-[#131822] rounded-2xl border border-[#D4A853]/30 p-4 shadow-2xl flex flex-col"
          >
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200/[0.12]">
              <h3 className="font-cinzel text-base font-bold text-[#E6C278] truncate">
                {previewImage.name || 'Image Preview'}
              </h3>
              <button
                onClick={() => setPreviewImage(null)}
                className="text-[#9AA4B8] hover:text-[#E6E9F0] text-lg px-2"
              >
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-auto max-h-[70vh] flex items-center justify-center bg-[#1B2230] rounded-lg p-2">
              <img
                src={previewImage.url}
                alt={previewImage.name}
                className="max-h-[68vh] max-w-full object-contain rounded"
              />
            </div>
            <div className="flex items-center justify-end gap-3 pt-3 mt-2 border-t border-slate-200/[0.12]">
              <button
                onClick={() => {
                  copyToClipboard(previewImage.url);
                  setPreviewImage(null);
                }}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D4A853] hover:bg-[#E6C278] text-[#0D1017] font-bold text-xs shadow transition"
              >
                <Copy className="w-3.5 h-3.5" /> Copy URL
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Upload Modal */}
      {showUploadModal && (
        <div
          onClick={() => setShowUploadModal(false)}
          className="fixed inset-0 z-50 bg-[#0D1017]/[0.85] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#131822] rounded-2xl border border-[#D4A853]/30 p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200/[0.12]">
              <h3 className="font-cinzel text-base font-bold text-[#E6C278]">
                Upload Map / Image to Cloud
              </h3>
              <button
                onClick={() => setShowUploadModal(false)}
                className="text-[#9AA4B8] hover:text-[#E6E9F0] text-lg px-2"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#E6C278] mb-1">
                  Image / Map Name:
                </label>
                <input
                  type="text"
                  value={uploadName}
                  onChange={(e) => setUploadName(e.target.value)}
                  placeholder="e.g. Dragon Lair Map, Goblin Token..."
                  className="w-full px-3.5 py-2 rounded-xl bg-[#1B2230] border border-slate-200/[0.14] text-[#E6E9F0] text-sm focus:outline-none focus:border-[#D4A853]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#E6C278] mb-1">
                  Select Image File:
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleUploadFile}
                  disabled={uploading}
                  className="w-full text-xs text-[#9AA4B8] file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-[#D4A853] file:text-[#0D1017] hover:file:bg-[#E6C278] cursor-pointer"
                />
              </div>

              {uploading && (
                <div className="flex items-center justify-center gap-2 py-3 text-[#D4A853] text-xs">
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Uploading image to ImgBB &amp; Supabase...</span>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-4 mt-4 border-t border-slate-200/[0.12]">
              <button
                onClick={() => setShowUploadModal(false)}
                className="px-4 py-2 rounded-xl bg-[#242D40] text-[#C2C9D6] text-xs font-medium hover:bg-[#2E3951] transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="w-full py-4 text-center border-t border-slate-200/10 bg-[#131822]/95 text-[11px] text-[#68738A] font-sans">
        WebDND &bull; Cloud Image Gallery (ImgBB &amp; Supabase) &bull; Next.js + Tailwind CSS
      </footer>

    </div>
  );
}
