// ============ STATE & DOM ELEMENTS ============
let currentAiImageUrl = null;
let currentPreset = 'floral';

// ============ PROMPT STRUCTURAL 2D WRAPPER & HELPERS ============

function getPaperSpecs(paperSize) {
  const specs = {
    'Strip': { width: 416, height: 1040, ratioText: "ultra-tall vertical strip layout, 1:2.5 aspect ratio" },
    '4R': { width: 512, height: 768, ratioText: "standard 2:3 portrait photo frame ratio" },
    '2R': { width: 512, height: 683, ratioText: "3:4 vertical frame layout" },
  };
  const key = Object.keys(specs).find(k => k.toLowerCase() === String(paperSize || '').toLowerCase());
  return specs[key] || specs[paperSize] || specs['Strip'];
}

function buildFinalPrompt(userPrompt) {
  const configRaw = localStorage.getItem('pendingFrameConfig');
  const config = configRaw ? JSON.parse(configRaw) : {};
  const paperSize = config.paperSize || 'Strip';
  const orientation = config.orientation || 'portrait';
  const titleColor = config.titleColor || '';
  const spec = getPaperSpecs(paperSize);

  const qualityKeywords = "masterpiece graphic design, trending on Dribbble, ultra-clean vector lines, professional print template, sharp crisp details, 8k resolution";
  const borderRule = "intricate corner decorations, elegant ornate edge-to-edge frame borders, perfectly balanced symmetrical composition";
  const centerExclusion = "IMPORTANT: Keep the center background completely clean and empty for photo placeholders. DO NOT draw any portraits, faces, internal boxes, or central focal points.";
  const colorSpec = titleColor ? `harmonious color palette with ${titleColor} accent highlights` : "vibrant cohesive color palette";

  return `A high-end 2D photobooth frame background design for ${paperSize} paper in ${orientation} orientation. Layout: ${spec.ratioText}. Theme: ${userPrompt}. Style: ${qualityKeywords}. Framing: ${borderRule}, ${colorSpec}. ${centerExclusion}. Full bleed print design graphic asset.`;
}

/**
 * Mendapatkan resolusi fisik (width x height) berdasarkan paperSize dan orientation
 */
function getPhysicalDimensions(paperSize, orientation) {
    const sizeKey = (paperSize || '4R').toLowerCase();
    const isLandscape = (orientation || 'Portrait').toLowerCase() === 'landscape';

    if (sizeKey === '2r') {
        return isLandscape ? { width: 716, height: 512 } : { width: 512, height: 716 };
    } else if (sizeKey === 'strip') {
        return isLandscape ? { width: 1280, height: 512 } : { width: 512, height: 1280 };
    } else { // 4R
        return isLandscape ? { width: 768, height: 512 } : { width: 512, height: 768 };
    }
}

/** Convert Base64 Data URL to Blob */
function dataURLtoBlob(dataurl) {
    const arr = dataurl.split(',');
    const mime = arr[0].match(/:(.*?);/)[1];
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
        u8arr[n] = bstr.charCodeAt(n);
    }
    return new Blob([u8arr], { type: mime });
}

/** Create a single photo-slot element (AI-themed overlay) */
function createSlotElement(index) {
    const slot = document.createElement('div');
    slot.className = 'slot-placeholder flex-grow border border-dashed border-white/60 bg-black/30 backdrop-blur-[2px] flex flex-col items-center justify-center rounded-lg min-h-0 transition-all shadow-md';
    slot.setAttribute('data-slot-placeholder', 'true');
    slot.innerHTML = `
        <div data-html2canvas-ignore="true" class="flex flex-col items-center justify-center">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6 text-white/70 mb-1" fill="none"
                viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                    d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <span class="text-white/80 text-xs font-bold tracking-widest">SLOT ${index}</span>
        </div>
    `;
    return slot;
}

/** Render N slots with correct layout (flex-col for 1-3, grid 2×2 for 4) */
function renderSlots(count) {
    const container = document.getElementById('slots-container');
    if (!container) return;
    container.innerHTML = '';
    const n = Math.max(1, Math.min(count, 4));

    if (n === 4) {
        container.className = 'w-full flex-grow grid grid-cols-2 grid-rows-2 z-10';
        container.style.padding = '3% 4%';
        container.style.gap = '2%';
    } else {
        container.className = 'w-full flex-grow flex flex-col z-10';
        container.style.padding = '3% 4%';
        container.style.gap = '2%';
    }

    for (let i = 1; i <= n; i++) {
        container.appendChild(createSlotElement(i));
    }
}

/**
 * Aspect ratio map matching actual PNG resolutions from Cloudflare AI.
 * Strip: 512x1280 → 2/5, 4R: 512x768 → 2/3, 2R: 512x716 → 512/716
 */
const paperAspectRatios = {
    'strip': { portrait: { w: 512, h: 1280 }, landscape: { w: 1280, h: 512 } },
    '4r':    { portrait: { w: 512, h: 768 },  landscape: { w: 768,  h: 512 } },
    '2r':    { portrait: { w: 512, h: 716 },  landscape: { w: 716,  h: 512 } }
};

/** Max height the canvas preview can occupy (px), auto-scales width from aspect ratio */
const CANVAS_MAX_HEIGHT = 600;

function applyCanvasDimensions(paperSize, orientation) {
    const canvas = document.getElementById('canvas-preview');
    if (!canvas) return;

    const sizeKey = (paperSize || '4R').toLowerCase();
    const orientKey = (orientation || 'Portrait').toLowerCase();

    const dims = (paperAspectRatios[sizeKey] && paperAspectRatios[sizeKey][orientKey])
        ? paperAspectRatios[sizeKey][orientKey]
        : paperAspectRatios['4r']['portrait'];

    // Set CSS aspect-ratio for pixel-perfect ratio matching
    canvas.style.aspectRatio = `${dims.w} / ${dims.h}`;

    // Compute display size: constrain by max-height, derive width from ratio
    const displayHeight = Math.min(CANVAS_MAX_HEIGHT, dims.h);
    const displayWidth = Math.round(displayHeight * (dims.w / dims.h));

    canvas.style.width = `${displayWidth}px`;
    canvas.style.height = `${displayHeight}px`;
    canvas.style.maxHeight = `${CANVAS_MAX_HEIGHT}px`;
}

/** Add Emoji / Sticker and handle Drag and Drop & Double Click to Delete */
function addSticker(emoji) {
    const layer = document.getElementById('sticker-layer');
    if (!layer) return;

    const sticker = document.createElement('div');
    sticker.className = 'sticker-item absolute cursor-move select-none text-3xl pointer-events-auto touch-none transition-transform hover:scale-110';
    sticker.textContent = emoji;

    const canvas = document.getElementById('canvas-preview');
    const rect = canvas ? canvas.getBoundingClientRect() : { width: 300, height: 400 };

    sticker.style.left = `${rect.width / 2 - 16}px`;
    sticker.style.top = `${rect.height / 2 - 16}px`;

    let isDragging = false;
    let startX = 0, startY = 0;
    let initialLeft = 0, initialTop = 0;

    function onPointerDown(e) {
        isDragging = true;
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        startX = clientX;
        startY = clientY;
        initialLeft = parseFloat(sticker.style.left) || 0;
        initialTop = parseFloat(sticker.style.top) || 0;
        sticker.classList.add('z-30');
        e.stopPropagation();
    }

    function onPointerMove(e) {
        if (!isDragging) return;
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        const dx = clientX - startX;
        const dy = clientY - startY;
        sticker.style.left = `${initialLeft + dx}px`;
        sticker.style.top = `${initialTop + dy}px`;
    }

    function onPointerUp() {
        isDragging = false;
        sticker.classList.remove('z-30');
    }

    sticker.addEventListener('mousedown', onPointerDown);
    window.addEventListener('mousemove', onPointerMove);
    window.addEventListener('mouseup', onPointerUp);

    sticker.addEventListener('touchstart', onPointerDown, { passive: false });
    window.addEventListener('touchmove', onPointerMove, { passive: false });
    window.addEventListener('touchend', onPointerUp);

    sticker.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        window.removeEventListener('mousemove', onPointerMove);
        window.removeEventListener('mouseup', onPointerUp);
        window.removeEventListener('touchmove', onPointerMove);
        window.removeEventListener('touchend', onPointerUp);
        sticker.remove();
    });

    layer.appendChild(sticker);
}

// Preset description templates
const promptTemplates = {
    floral: "Soft pastel floral botanical garden with delicate cherry blossoms, gentle watercolor tones",
    y2k: "Y2K cyber aesthetic with metallic chrome hearts, vibrant magenta and cyan holographic reflections",
    retro: "Retro 90s aesthetic poster style with pastel abstract shapes and subtle grain",
    cyberpunk: "Cyberpunk glowing neon wireframe with electric violet and deep indigo backdrop",
    minimalist: "Minimalist modern luxury design with clean white marble veins and subtle dark accents",
    ghibli: "Studio Ghibli style painterly sky with fluffy clouds and soft golden hour light",
    hologlass: "Translucent frosted glass refractions with iridescent pastel rainbow gradient glow",
    clay: "Cute 3D clay aesthetic with smooth puffy shapes and soft studio lighting",
    darkacademia: "Moody antique botanical baroque design with dried flowers and vintage gold foil accents",
    cosmic: "Celestial deep space galaxy with glowing stardust and rich amethyst nebula",
    watercolor: "Flowing artistic watercolor splash with ethereal pastel tones and gold dust speckles"
};

// ============ INIT ON PAGE LOAD ============
document.addEventListener('DOMContentLoaded', () => {
    let config = null;
    try {
        const raw = localStorage.getItem('pendingFrameConfig');
        if (raw) config = JSON.parse(raw);
    } catch (e) {
        console.warn('Could not parse pendingFrameConfig, using fallback defaults:', e);
    }

    if (!config) {
        config = {
            name: 'My AI Frame',
            paperSize: '4R',
            orientation: 'Portrait',
            photoSlots: 2,
            extraTitle: 'Party Event',
            subtext: '10/08/2026',
            titleColor: '#ffffff',
            subtextColor: '#f3e8ff'
        };
    }

    const previewTitle = document.getElementById('preview-title');
    const previewSubtext = document.getElementById('preview-subtext');
    if (previewTitle) {
        previewTitle.textContent = config.extraTitle || 'Party Event';
        if (config.titleColor) previewTitle.style.color = config.titleColor;
    }

    if (previewSubtext) {
        previewSubtext.textContent = config.subtext || '10/08/2026';
        if (config.subtextColor) previewSubtext.style.color = config.subtextColor;
    }

    applyCanvasDimensions(config.paperSize, config.orientation);
    renderSlots(config.photoSlots || 2);

    // Initial Empty State: Clean dark slate canvas placeholder
    const canvasPreview = document.getElementById('canvas-preview');
    if (canvasPreview) {
        canvasPreview.style.backgroundImage = 'none';
        canvasPreview.style.backgroundColor = '#0f172a';
        canvasPreview.classList.remove('has-ai-bg');
    }

    const btnExport = document.getElementById('btn-export');
    const btnRegenerate = document.getElementById('btn-regenerate');
    if (btnExport) btnExport.disabled = true;
    if (btnRegenerate) btnRegenerate.disabled = true;

    document.querySelectorAll('#sticker-palette .sticker-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const emoji = btn.getAttribute('data-emoji');
            if (emoji) addSticker(emoji);
        });
    });

    const presetButtons = document.querySelectorAll('.preset-btn');
    const promptTextarea = document.getElementById('input-prompt');

    presetButtons.forEach(button => {
        const presetKey = button.getAttribute('data-preset');
        if (presetKey === currentPreset) {
            button.classList.add('ring-2', 'ring-purple-500', 'border-purple-500', 'bg-purple-50', 'text-purple-700');
        }

        button.addEventListener('click', () => {
            currentPreset = presetKey;
            presetButtons.forEach(b => b.classList.remove('ring-2', 'ring-purple-500', 'border-purple-500', 'bg-purple-50', 'text-purple-700'));
            button.classList.add('ring-2', 'ring-purple-500', 'border-purple-500', 'bg-purple-50', 'text-purple-700');

            if (promptTemplates[presetKey] && promptTextarea) {
                promptTextarea.value = promptTemplates[presetKey];
            }
        });
    });

    const clearBtn = document.getElementById('btn-clear');
    if (clearBtn && promptTextarea) {
        clearBtn.addEventListener('click', () => {
            promptTextarea.value = '';
        });
    }
});

// ============ GENERATE FUNCTION (AI PIPELINE) ============
async function executeAiGeneration() {
    const btnGenerate = document.getElementById('btn-generate');
    const btnRegenerate = document.getElementById('btn-regenerate');
    const promptInputEl = document.getElementById('input-prompt');
    const userPrompt = promptInputEl ? promptInputEl.value.trim() : '';

    if (!userPrompt) {
        alert('Silakan ketik deskripsi tema desain terlebih dahulu!');
        return;
    }

    const originalBtnText = btnGenerate.innerHTML;
    btnGenerate.disabled = true;
    if (btnRegenerate) btnRegenerate.disabled = true;
    btnGenerate.innerHTML = '✨ Cloudflare AI Sedang Melukis & Melubangi Slot...';

    try {
        let config = {};
        try {
            const raw = localStorage.getItem('pendingFrameConfig');
            if (raw) config = JSON.parse(raw);
        } catch (e) { /* ignore */ }

        const paperSize = config.paperSize || '4R';
        const orientation = config.orientation || 'Portrait';
        const photoSlots = parseInt(config.photoSlots) || 2;
        const hasText = !!(config.extraTitle || config.subtext);
        const titleColor = config.titleColor || '#ffffff';

        const finalPrompt = buildFinalPrompt(userPrompt);

        const payload = {
            prompt: finalPrompt,
            stylePreset: currentPreset,
            paperSize: paperSize,
            orientation: orientation,
            photoSlots: photoSlots,
            hasText: hasText,
            titleColor: titleColor,
        };

        console.log('🚀 [PIPELINE] Request ke NestJS Backend:', payload);

        const response = await fetch('http://localhost:3000/ai/generate', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const errorJson = await response.json().catch(() => ({}));
            throw new Error(errorJson.message || `Gagal generate dari Backend NestJS (Status ${response.status})`);
        }

        const data = await response.json();
        const imageUrl = data.imageUrl;

        if (!imageUrl) {
            throw new Error('Backend tidak mengembalikan field imageUrl');
        }

        // Preload Gambar Transparan
        const imgLoader = new Image();
        imgLoader.src = imageUrl;

        await new Promise((resolve, reject) => {
            imgLoader.onload = () => resolve(true);
            imgLoader.onerror = () => reject(new Error('Gagal memuat gambar hasil punch-out.'));
        });

        // Pasang hasil PNG transparan ke Canvas Preview
        const canvasPreview = document.getElementById('canvas-preview');
        if (canvasPreview) {
            canvasPreview.style.backgroundImage = `url('${imageUrl}')`;
            canvasPreview.style.backgroundSize = '100% 100%';
            canvasPreview.style.backgroundRepeat = 'no-repeat';
            canvasPreview.style.backgroundPosition = 'center';
            canvasPreview.style.backgroundColor = '#1e293b'; // Background canvas netral
            canvasPreview.classList.add('has-ai-bg'); // Aktifkan mode hilang shadow pada slot
        }

        currentAiImageUrl = imageUrl;

        // Update Prompt Debug Box
        const debugBox = document.getElementById('prompt-debug-box');
        const debugText = document.getElementById('prompt-debug-text');
        const specsBadge = document.getElementById('prompt-specs-badge');
        if (debugBox && debugText) {
            debugText.textContent = data.finalPrompt || payload.prompt;
            if (specsBadge) {
                specsBadge.textContent = `${paperSize} • ${orientation} • ${photoSlots} Slots • Cloudflare FLUX.1`;
            }
            debugBox.classList.remove('hidden');
        }

        // Aktifkan Export & Regenerate Button
        const btnExport = document.getElementById('btn-export');
        if (btnExport) btnExport.disabled = false;
        if (btnRegenerate) btnRegenerate.disabled = false;

    } catch (error) {
        console.error('Error Generator AI:', error);
        alert('Gagal Generate: ' + (error.message || error));
    } finally {
        btnGenerate.disabled = false;
        btnGenerate.innerHTML = originalBtnText;
        if (btnRegenerate) btnRegenerate.disabled = false;
    }
}

// Event Listeners
const btnGenerate = document.getElementById('btn-generate');
if (btnGenerate) {
    btnGenerate.addEventListener('click', () => executeAiGeneration());
}

const btnRegenerate = document.getElementById('btn-regenerate');
if (btnRegenerate) {
    btnRegenerate.addEventListener('click', () => {
        executeAiGeneration();
    });
}


// ============ EXPORT & SAVE BUTTON ============
const btnExport = document.getElementById('btn-export') || document.getElementById('btn-save');
if (btnExport) {
    btnExport.addEventListener('click', async () => {
        const canvasElement = document.getElementById('canvas-preview');
        if (!canvasElement) {
            alert('Elemen canvas preview tidak ditemukan!');
            return;
        }

        const originalHTML = btnExport.innerHTML;
        btnExport.innerText = '⏳ Saving & Exporting...';
        btnExport.disabled = true;

        try {
            // --- Hide slot placeholders for clean export ---
            const slotPlaceholders = canvasElement.querySelectorAll('.slot-placeholder, [data-slot-placeholder]');
            const savedSlotStyles = [];
            slotPlaceholders.forEach((el, i) => {
                savedSlotStyles[i] = {
                    visibility: el.style.visibility,
                    background: el.style.background,
                    backgroundColor: el.style.backgroundColor,
                    border: el.style.border,
                    backdropFilter: el.style.backdropFilter,
                    webkitBackdropFilter: el.style.webkitBackdropFilter,
                };
                el.style.visibility = 'hidden';
                el.style.background = 'transparent';
                el.style.backgroundColor = 'transparent';
                el.style.border = 'none';
                el.style.backdropFilter = 'none';
                el.style.webkitBackdropFilter = 'none';
            });

            const canvas = await html2canvas(canvasElement, {
                scale: 3,
                useCORS: true,
                allowTaint: true,
                logging: false,
                backgroundColor: null // Pertahankan transparansi PNG
            });

            // --- Restore slot placeholders immediately after capture ---
            slotPlaceholders.forEach((el, i) => {
                const s = savedSlotStyles[i];
                el.style.visibility = s.visibility;
                el.style.background = s.background;
                el.style.backgroundColor = s.backgroundColor;
                el.style.border = s.border;
                el.style.backdropFilter = s.backdropFilter;
                el.style.webkitBackdropFilter = s.webkitBackdropFilter;
            });

            const imageUri = canvas.toDataURL('image/png');

            let config = {};
            try {
                const savedConfig = localStorage.getItem('pendingFrameConfig');
                if (savedConfig) config = JSON.parse(savedConfig);
            } catch (e) {
                console.warn('Error reading config during export:', e);
            }
            const promptValue = document.getElementById('input-prompt')?.value || 'AI Generated Design';

            const payload = {
                name: config.name || 'My AI Frame',
                paperSize: config.paperSize || '4R',
                orientation: config.orientation || 'Portrait',
                photoSlots: `${config.photoSlots || 2}-Slot Split`,
                hasBranding: true,
                extraTitle: config.extraTitle || 'Party Event',
                subtext: config.subtext || '',
                stylePreset: currentPreset || 'Custom Prompt',
                promptDescription: promptValue,
                imageUrl: imageUri
            };

            const response = await fetch('http://localhost:3000/frames', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                const errData = await response.json().catch(() => ({}));
                throw new Error(errData.message || `Gagal menyimpan data ke Database (${response.status})`);
            }

            const blob = dataURLtoBlob(imageUri);
            const defaultFileName = `${(config.name || 'frame-ai').toLowerCase().replace(/\s+/g, '-')}.png`;

            if ('showSaveFilePicker' in window) {
                try {
                    const fileHandle = await window.showSaveFilePicker({
                        suggestedName: defaultFileName,
                        types: [{ description: 'PNG Image', accept: { 'image/png': ['.png'] } }]
                    });

                    const writableStream = await fileHandle.createWritable();
                    await writableStream.write(blob);
                    await writableStream.close();

                    alert('🎉 Frame berhasil disimpan ke Database dan didownload ke komputer kamu!');
                    localStorage.removeItem('pendingFrameConfig');
                    window.location.href = 'collections.html';
                } catch (pickerErr) {
                    if (pickerErr.name === 'AbortError') {
                        alert('ℹ️ Data frame BERHASIL disimpan ke Database, namun download file lokal dibatalkan.');
                        localStorage.removeItem('pendingFrameConfig');
                        window.location.href = 'collections.html';
                    } else {
                        console.error('File Picker Error:', pickerErr);
                        alert(`Data frame tersimpan di Database, namun terjadi kesalahan saat menyimpan file lokal: ${pickerErr.message}`);
                    }
                }
            } else {
                const downloadLink = document.createElement('a');
                downloadLink.href = blobUrl;
                downloadLink.download = defaultFileName;
                document.body.appendChild(downloadLink);
                downloadLink.click();
                document.body.removeChild(downloadLink);
                setTimeout(() => URL.revokeObjectURL(blobUrl), 100);

                alert('🎉 Frame berhasil disimpan ke Database & didownload!');
                localStorage.removeItem('pendingFrameConfig');
                window.location.href = 'collections.html';
            }

        } catch (error) {
            console.error('Export Error:', error);
            alert(`Terjadi kesalahan: ${error.message}`);
        } finally {
            // Safety: ensure slot placeholders are always restored to visible
            const allSlots = canvasElement.querySelectorAll('.slot-placeholder, [data-slot-placeholder]');
            allSlots.forEach(el => {
                el.style.visibility = '';
                el.style.background = '';
                el.style.backgroundColor = '';
                el.style.border = '';
                el.style.backdropFilter = '';
                el.style.webkitBackdropFilter = '';
            });
            btnExport.innerHTML = originalHTML;
            btnExport.disabled = false;
        }
    });
}
