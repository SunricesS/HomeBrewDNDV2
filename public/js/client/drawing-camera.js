// ============================================================
// WebDND Client — Harita Cizimi, Resim Surukle-Birak & Kamera Kontrolu
// ============================================================

// ============================================================
// ÇİZİM KATMANI (DRAWING LAYER)
// ============================================================

const canvas = document.getElementById('drawing-layer');
const ctx = canvas ? canvas.getContext('2d') : null;
let localDrawHistory = [];

// Çizim Araçları State
let currentDrawTool = 'pan'; // 'pan', 'pen', 'straightLine', 'arrow', 'rect', 'circle', 'eraser'
let currentDrawColor = '#e74c3c';
let currentDrawWidth = 6;
let currentEraserWidth = 20;
let currentFillEnabled = false;

let isDrawing = false;
let isDrawingShape = false;
let shapeStartX = 0;
let shapeStartY = 0;
let lastX = 0;
let lastY = 0;

if (canvas && ctx) {
  function resizeCanvas() {
    canvas.width = gameMap.clientWidth || 2000;
    canvas.height = gameMap.clientHeight || 1500;
    redrawHistory();
    if (window.__webdnd_grid && typeof window.__webdnd_grid.resize === 'function') {
      window.__webdnd_grid.resize();
    }
  }

  window.addEventListener('resize', resizeCanvas);
  setTimeout(resizeCanvas, 100);

  // Hex to RGBA yardımcı fonksiyonu
  function hexToRgba(hex, alpha = 0.25) {
    if (!hex || typeof hex !== 'string') return `rgba(231, 76, 60, ${alpha})`;
    let c = hex.replace('#', '');
    if (c.length === 3) c = c.split('').map(x => x + x).join('');
    const num = parseInt(c, 16);
    if (isNaN(num)) return `rgba(231, 76, 60, ${alpha})`;
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  // Bireysel Çizim Nesnesini Çizme (Çizgi, Şekil veya Silgi)
  function renderDrawItem(item) {
    if (!item) return;
    const type = item.type || 'line';
    const color = item.color || '#e74c3c';
    const width = item.width || 3;
    const x0 = item.x0;
    const y0 = item.y0;
    const x1 = item.x1;
    const y1 = item.y1;

    ctx.save();

    if (type === 'erase') {
      // Piksel / Fırça Silgisi: İstenilen kısmı saydamlaştırır
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.strokeStyle = 'rgba(0,0,0,1)';
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.closePath();
    } else if (type === 'rect') {
      const rx = Math.min(x0, x1);
      const ry = Math.min(y0, y1);
      const rw = Math.abs(x1 - x0);
      const rh = Math.abs(y1 - y0);
      if (item.fill) {
        ctx.fillStyle = hexToRgba(color, 0.28);
        ctx.fillRect(rx, ry, rw, rh);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineJoin = 'round';
      ctx.strokeRect(rx, ry, rw, rh);
    } else if (type === 'circle') {
      const radius = Math.hypot(x1 - x0, y1 - y0);
      ctx.beginPath();
      ctx.arc(x0, y0, radius, 0, Math.PI * 2);
      if (item.fill) {
        ctx.fillStyle = hexToRgba(color, 0.28);
        ctx.fill();
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
      ctx.closePath();
    } else if (type === 'arrow') {
      const headLen = Math.max(14, width * 3);
      const angle = Math.atan2(y1 - y0, x1 - x0);
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';

      // Gövde çizgisi
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();

      // Ok ucu üçgeni
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 - headLen * Math.cos(angle - Math.PI / 6), y1 - headLen * Math.sin(angle - Math.PI / 6));
      ctx.lineTo(x1 - headLen * Math.cos(angle + Math.PI / 6), y1 - headLen * Math.sin(angle + Math.PI / 6));
      ctx.closePath();
      ctx.fill();
    } else if (type === 'straightLine') {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.closePath();
    } else {
      // Serbest çizim parçası ('line')
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.closePath();
    }

    ctx.restore();
  }

  function redrawHistory() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    localDrawHistory.forEach(item => {
      renderDrawItem(item);
    });
  }

  // Throttled çizim emit
  const throttledDrawEmit = throttle((drawItem) => {
    socket.emit('drawLine', drawItem);
  }, 16);

  // Silgi İmleç Göstergesi
  const eraserCursor = document.getElementById('eraser-cursor');
  function updateEraserCursorPos(clientX, clientY) {
    if (!eraserCursor) return;
    if (currentDrawTool !== 'eraser') {
      eraserCursor.classList.add('hidden');
      return;
    }
    const containerRect = gameMapContainer.getBoundingClientRect();
    const x = clientX - containerRect.left;
    const y = clientY - containerRect.top;
    const currentZoom = window.__webdnd_zoom || 1;
    const visualSize = Math.max(12, currentEraserWidth * currentZoom);

    eraserCursor.style.left = `${x}px`;
    eraserCursor.style.top = `${y}px`;
    eraserCursor.style.width = `${visualSize}px`;
    eraserCursor.style.height = `${visualSize}px`;
    eraserCursor.classList.remove('hidden');
  }

  if (gameMapContainer) {
    gameMapContainer.addEventListener('mousemove', (e) => {
      if (currentDrawTool === 'eraser') {
        updateEraserCursorPos(e.clientX, e.clientY);
      }
    });
    gameMapContainer.addEventListener('mouseleave', () => {
      if (eraserCursor) eraserCursor.classList.add('hidden');
    });
  }

  // Mousedown
  canvas.addEventListener('mousedown', (e) => {
    if (window.__webdnd_isTargetingActive && window.__webdnd_isTargetingActive()) return;
    if (window.__webdnd_fog?.isEditorActive?.()) return;
    if (e.button !== 0 || window.__webdnd_isSpacePressed || currentDrawTool === 'pan') return;
    e.stopPropagation();

    const rect = canvas.getBoundingClientRect();
    const currentZoom = window.__webdnd_zoom || 1;
    const clickX = (e.clientX - rect.left) / currentZoom;
    const clickY = (e.clientY - rect.top) / currentZoom;

    if (currentDrawTool === 'rect' || currentDrawTool === 'circle' || currentDrawTool === 'straightLine' || currentDrawTool === 'arrow') {
      isDrawingShape = true;
      shapeStartX = clickX;
      shapeStartY = clickY;
    } else {
      isDrawing = true;
      lastX = clickX;
      lastY = clickY;

      // Silgi veya serbest çizim başlangıç noktası
      const activeWidth = currentDrawTool === 'eraser' ? currentEraserWidth : currentDrawWidth;
      const initialItem = {
        playerId: myId,
        type: currentDrawTool === 'eraser' ? 'erase' : 'line',
        x0: lastX,
        y0: lastY,
        x1: lastX + 0.1,
        y1: lastY + 0.1,
        color: currentDrawColor,
        width: activeWidth
      };
      renderDrawItem(initialItem);
      localDrawHistory.push(initialItem);
      throttledDrawEmit(initialItem);
    }
  });

  // Touchstart
  canvas.addEventListener('touchstart', (e) => {
    if (window.__webdnd_isTargetingActive && window.__webdnd_isTargetingActive()) return;
    if (window.__webdnd_fog?.isEditorActive?.()) return;
    if (e.touches.length > 1 || currentDrawTool === 'pan') { isDrawing = false; isDrawingShape = false; return; }
    e.stopPropagation();
    const rect = canvas.getBoundingClientRect();
    const touch = e.touches[0];
    const currentZoom = window.__webdnd_zoom || 1;
    const touchX = (touch.clientX - rect.left) / currentZoom;
    const touchY = (touch.clientY - rect.top) / currentZoom;

    if (currentDrawTool === 'rect' || currentDrawTool === 'circle' || currentDrawTool === 'straightLine' || currentDrawTool === 'arrow') {
      isDrawingShape = true;
      shapeStartX = touchX;
      shapeStartY = touchY;
    } else {
      isDrawing = true;
      lastX = touchX;
      lastY = touchY;
      const activeWidth = currentDrawTool === 'eraser' ? currentEraserWidth : currentDrawWidth;
      const initialItem = {
        playerId: myId,
        type: currentDrawTool === 'eraser' ? 'erase' : 'line',
        x0: lastX,
        y0: lastY,
        x1: lastX + 0.1,
        y1: lastY + 0.1,
        color: currentDrawColor,
        width: activeWidth
      };
      renderDrawItem(initialItem);
      localDrawHistory.push(initialItem);
      throttledDrawEmit(initialItem);
    }
  }, { passive: true });

  // Mousemove
  canvas.addEventListener('mousemove', (e) => {
    updateEraserCursorPos(e.clientX, e.clientY);

    const rect = canvas.getBoundingClientRect();
    const currentZoom = window.__webdnd_zoom || 1;
    const curX = (e.clientX - rect.left) / currentZoom;
    const curY = (e.clientY - rect.top) / currentZoom;

    if (isDrawingShape) {
      // Şekil önizlemesi (canlı olarak çizileni göster)
      redrawHistory();
      renderDrawItem({
        type: currentDrawTool,
        x0: shapeStartX,
        y0: shapeStartY,
        x1: curX,
        y1: curY,
        color: currentDrawColor,
        width: currentDrawWidth,
        fill: currentFillEnabled
      });
      return;
    }

    if (!isDrawing) return;

    const isErase = currentDrawTool === 'eraser';
    const activeWidth = isErase ? currentEraserWidth : currentDrawWidth;
    const drawItem = {
      playerId: myId,
      type: isErase ? 'erase' : 'line',
      x0: lastX,
      y0: lastY,
      x1: curX,
      y1: curY,
      color: currentDrawColor,
      width: activeWidth
    };

    renderDrawItem(drawItem);
    localDrawHistory.push(drawItem);
    throttledDrawEmit(drawItem);

    lastX = curX;
    lastY = curY;
  });

  // Touchmove
  canvas.addEventListener('touchmove', (e) => {
    if (e.touches.length > 1) return;
    const rect = canvas.getBoundingClientRect();
    const touch = e.touches[0];
    const currentZoom = window.__webdnd_zoom || 1;
    const curX = (touch.clientX - rect.left) / currentZoom;
    const curY = (touch.clientY - rect.top) / currentZoom;

    if (isDrawingShape) {
      e.preventDefault();
      redrawHistory();
      renderDrawItem({
        type: currentDrawTool,
        x0: shapeStartX,
        y0: shapeStartY,
        x1: curX,
        y1: curY,
        color: currentDrawColor,
        width: currentDrawWidth,
        fill: currentFillEnabled
      });
      return;
    }

    if (!isDrawing) return;
    e.preventDefault();

    const isErase = currentDrawTool === 'eraser';
    const activeWidth = isErase ? currentEraserWidth : currentDrawWidth;
    const drawItem = {
      playerId: myId,
      type: isErase ? 'erase' : 'line',
      x0: lastX,
      y0: lastY,
      x1: curX,
      y1: curY,
      color: currentDrawColor,
      width: activeWidth
    };

    renderDrawItem(drawItem);
    localDrawHistory.push(drawItem);
    throttledDrawEmit(drawItem);

    lastX = curX;
    lastY = curY;
  }, { passive: false });

  // Mouseup / Touchend
  function handleDrawEnd(clientX, clientY) {
    if (isDrawingShape) {
      isDrawingShape = false;
      const rect = canvas.getBoundingClientRect();
      const currentZoom = window.__webdnd_zoom || 1;
      const finalX = clientX != null ? (clientX - rect.left) / currentZoom : shapeStartX;
      const finalY = clientY != null ? (clientY - rect.top) / currentZoom : shapeStartY;

      if (Math.hypot(finalX - shapeStartX, finalY - shapeStartY) > 3) {
        const shapeItem = {
          playerId: myId,
          type: currentDrawTool,
          x0: shapeStartX,
          y0: shapeStartY,
          x1: finalX,
          y1: finalY,
          color: currentDrawColor,
          width: currentDrawWidth,
          fill: currentFillEnabled
        };
        localDrawHistory.push(shapeItem);
        redrawHistory();
        socket.emit('drawLine', shapeItem);
      } else {
        redrawHistory();
      }
    }
    isDrawing = false;
  }

  canvas.addEventListener('mouseup', (e) => handleDrawEnd(e.clientX, e.clientY));
  canvas.addEventListener('touchend', (e) => {
    const touch = e.changedTouches?.[0];
    handleDrawEnd(touch?.clientX, touch?.clientY);
  });
  canvas.addEventListener('mouseleave', () => {
    isDrawing = false;
    if (isDrawingShape) {
      isDrawingShape = false;
      redrawHistory();
    }
    if (eraserCursor) eraserCursor.classList.add('hidden');
  });
  canvas.addEventListener('touchcancel', () => {
    isDrawing = false;
    isDrawingShape = false;
  });


  // Moduler Socket koprusu (socket-bootstrap.js tarafindan kullanilir)
  window.__webdnd_drawing = {
    pushAndRenderRemote(data) {
      localDrawHistory.push(data);
      renderDrawItem(data);
    },
    setHistory(history) {
      localDrawHistory = Array.isArray(history) ? history : [];
      redrawHistory();
    },
    clearAll() {
      localDrawHistory = [];
      redrawHistory();
    },
    redraw() {
      redrawHistory();
    },
    getHistory() {
      return localDrawHistory;
    }
  };


  let lastClearedDrawings = null;

  // Geri Al (Undo)
  function undoLastDrawing() {
    // Eğer tüm çizimler temizlenmişse ve son temizlenen çizim yedeği varsa geri yükle
    if (localDrawHistory.length === 0 && lastClearedDrawings && lastClearedDrawings.length > 0) {
      localDrawHistory = [...lastClearedDrawings];
      lastClearedDrawings = null;
      redrawHistory();
      socket.emit('restoreDrawings', localDrawHistory);
      showDrawingToast(t('draw_restored_toast', {}, '↩️ Çizimler başarıyla geri yüklendi.'));
      return;
    }

    socket.emit('undoDraw');
    for (let i = localDrawHistory.length - 1; i >= 0; i--) {
      if (localDrawHistory[i].playerId === myId) {
        localDrawHistory.splice(i, 1);
        redrawHistory();
        break;
      }
    }
  }

  // ============================================================
  // ÇİZİM PANELİ KONTROLLERİ & ETKİLEŞİMLERİ (UI BINDINGS)
  // ============================================================

  const toolbar = document.getElementById('map-draw-toolbar');
  const toolBtns = document.querySelectorAll('.draw-btn[data-tool]');
  const sizePills = document.querySelectorAll('.size-pill');
  const sizeSlider = document.getElementById('draw-size-slider');
  const sizePreview = document.getElementById('draw-size-preview');
  const sizeLabel = document.getElementById('draw-size-label');
  const colorDots = document.querySelectorAll('.color-dot');
  const customColorInput = document.getElementById('draw-custom-color');
  const fillCheckbox = document.getElementById('draw-fill-checkbox');
  const fillToggleLabel = document.getElementById('draw-fill-toggle-label');
  const colorSettingItem = document.getElementById('draw-color-setting-item');
  const btnUndo = document.getElementById('btn-draw-undo');
  const btnClearDraw = document.getElementById('btn-draw-clear');
  const btnToggleOptions = document.getElementById('btn-toggle-draw-options');
  const settingsRow = document.getElementById('draw-settings-row');

  // Araç Değiştirme Fonksiyonu
  function setDrawTool(toolName) {
    currentDrawTool = toolName;
    window.__webdnd_currentDrawTool = toolName;
    window.__webdnd_toolMode = toolName;

    // Pan durumunu sıfırla (araç değiştiğinde takılı kalmayı önler)
    window.__webdnd_isPanning = false;
    if (typeof window.__webdnd_stopPan === 'function') {
      window.__webdnd_stopPan();
    }

    // Tool butonlarının aktif durumunu güncelle
    toolBtns.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tool === toolName);
    });

    // Canvas etkileşimi: El aracında pointer-events kapatılır (harita sürüklenir), çizimde açılır
    if (canvas) {
      canvas.style.pointerEvents = toolName === 'pan' ? 'none' : 'auto';
    }

    // Harita imleç sınıfını güncelle
    if (gameMapContainer) {
      gameMapContainer.classList.toggle('tool-mode-pan', toolName === 'pan');
      gameMapContainer.classList.toggle('tool-mode-draw', toolName !== 'pan' && toolName !== 'eraser');
      gameMapContainer.classList.toggle('tool-mode-eraser', toolName === 'eraser');
    }

    // Pan modunda alt ayar satırını gizle, çizim/silgi modunda göster
    if (settingsRow) {
      if (toolName === 'pan') {
        settingsRow.classList.add('hidden');
      } else {
        settingsRow.classList.remove('hidden');
      }
    }

    // Silgi modunda renk seçici ve dolgu gizlenir, kalınlık etiketi "Silgi:" olur
    const isEraser = toolName === 'eraser';
    if (colorSettingItem) colorSettingItem.style.display = isEraser ? 'none' : 'flex';
    if (fillToggleLabel) fillToggleLabel.style.display = (toolName === 'rect' || toolName === 'circle') ? 'inline-flex' : 'none';
    if (sizeLabel) sizeLabel.textContent = isEraser ? 'Silgi:' : 'Kalınlık:';

    // Slider ve pill değerini silgi / kalem boyutuna göre ayarla
    const currentSize = isEraser ? currentEraserWidth : currentDrawWidth;
    if (sizeSlider) sizeSlider.value = currentSize;
    if (sizePreview) sizePreview.textContent = `${currentSize}px`;
    updateSizePillActive(currentSize);

    if (!isEraser && eraserCursor) {
      eraserCursor.classList.add('hidden');
    }
  }
  window.__webdnd_setToolMode = setDrawTool;
  window.__webdnd_getCurrentDrawTool = () => currentDrawTool;

  // Kalınlık Pill Aktiflik Güncelleme
  function updateSizePillActive(val) {
    sizePills.forEach(pill => {
      pill.classList.toggle('active', parseInt(pill.dataset.size) === val);
    });
  }

  function setDrawSize(sizeVal) {
    const val = Math.max(2, Math.min(100, parseInt(sizeVal) || 6));
    if (currentDrawTool === 'eraser') {
      currentEraserWidth = val;
    } else {
      currentDrawWidth = val;
    }
    if (sizeSlider) sizeSlider.value = val;
    if (sizePreview) sizePreview.textContent = `${val}px`;
    updateSizePillActive(val);
  }

  function setDrawColor(colorVal) {
    currentDrawColor = colorVal;
    if (customColorInput) customColorInput.value = colorVal;
    colorDots.forEach(dot => {
      dot.classList.toggle('active', dot.dataset.color?.toLowerCase() === colorVal?.toLowerCase());
    });
  }

  // Araç Buton Tıklamaları
  toolBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      setDrawTool(btn.dataset.tool);
    });
  });

  // Kalınlık Butonları
  sizePills.forEach(pill => {
    pill.addEventListener('click', () => {
      setDrawSize(parseInt(pill.dataset.size));
    });
  });

  // Slider
  if (sizeSlider) {
    sizeSlider.addEventListener('input', (e) => {
      setDrawSize(parseInt(e.target.value));
    });
  }

  // Renk Noktaları
  colorDots.forEach(dot => {
    dot.addEventListener('click', () => {
      setDrawColor(dot.dataset.color);
    });
  });

  // Özel Renk Seçici
  if (customColorInput) {
    customColorInput.addEventListener('input', (e) => {
      setDrawColor(e.target.value);
    });
  }

  // Dolgu Checkbox
  if (fillCheckbox) {
    fillCheckbox.addEventListener('change', (e) => {
      currentFillEnabled = Boolean(e.target.checked);
    });
  }

  // Ayarları Aç / Kapat Butonu
  if (btnToggleOptions && settingsRow) {
    btnToggleOptions.addEventListener('click', () => {
      settingsRow.classList.toggle('hidden');
    });
  }

  // Geri Al Butonu
  if (btnUndo) {
    btnUndo.addEventListener('click', undoLastDrawing);
  }

  function showDrawingToast(messageHtml, actionBtnText = null, onAction = null) {
    const container = document.getElementById('game-map') || document.body;
    const toast = document.createElement('div');
    toast.className = 'dice-toast';
    toast.style.zIndex = '9999';
    toast.innerHTML = messageHtml;

    if (actionBtnText && typeof onAction === 'function') {
      const actionBtn = document.createElement('button');
      actionBtn.type = 'button';
      actionBtn.textContent = actionBtnText;
      actionBtn.style.cssText = 'margin-left: 10px; padding: 2px 8px; background: #c5a059; color: #1a1008; border: 1px solid #e8d8c3; border-radius: 4px; font-weight: 700; font-size: 11px; cursor: pointer; transition: filter 0.15s;';
      actionBtn.onmouseenter = () => actionBtn.style.filter = 'brightness(1.2)';
      actionBtn.onmouseleave = () => actionBtn.style.filter = 'none';
      actionBtn.onclick = (e) => {
        e.stopPropagation();
        onAction();
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      };
      toast.appendChild(actionBtn);
    }

    container.appendChild(toast);
    setTimeout(() => {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 4000);
  }

  // Çizimleri Temizle Butonları (Tümünü Sil)
  const handleClearAllDrawings = (e) => {
    if (e) {
      if (typeof e.stopPropagation === 'function') e.stopPropagation();
      if (typeof e.preventDefault === 'function') e.preventDefault();
    }

    if (!localDrawHistory || localDrawHistory.length === 0) {
      showDrawingToast(t('draw_empty_toast', {}, 'Haritada silinecek çizim bulunmuyor.'));
      return;
    }

    // Geri alma (Undo) için yedeği sakla
    lastClearedDrawings = [...localDrawHistory];
    localDrawHistory = [];
    redrawHistory();
    socket.emit('requestClearAllDrawings');

    // Kullanıcıya şık, geri alınabilir bildirim göster
    showDrawingToast(
      t('draw_cleared_toast', {}, '🗑️ Haritadaki tüm çizimler temizlendi.'),
      t('draw_undo', {}, '↩️ Geri Al'),
      () => {
        undoLastDrawing();
      }
    );
  };

  if (btnClearDraw) {
    btnClearDraw.addEventListener('click', handleClearAllDrawings);
  }

  const btnClearAllDrawings = document.getElementById('btn-clear-all-drawings');
  if (btnClearAllDrawings) {
    btnClearAllDrawings.addEventListener('click', handleClearAllDrawings);
  }

  const btnClearMyDrawings = document.getElementById('btn-clear-my-drawings');
  if (btnClearMyDrawings) {
    btnClearMyDrawings.addEventListener('click', () => {
      socket.emit('requestClearMyDrawings');
    });
  }

  // Klavye Kısayolları (Çizim Araçları)
  document.addEventListener('keydown', (e) => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;

    // Ctrl+Z (Undo)
    if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) {
      e.preventDefault();
      undoLastDrawing();
      return;
    }

    if (e.key === 'h' || e.key === 'H') {
      setDrawTool('pan');
    } else if (e.key === 'p' || e.key === 'P') {
      setDrawTool('pen');
    } else if (e.key === 'l' || e.key === 'L') {
      setDrawTool('straightLine');
    } else if (e.key === 'a' || e.key === 'A') {
      setDrawTool('arrow');
    } else if (e.key === 'r' || e.key === 'R') {
      setDrawTool('rect');
    } else if (e.key === 'c' || e.key === 'C') {
      setDrawTool('circle');
    } else if (e.key === 'e' || e.key === 'E') {
      setDrawTool('eraser');
    } else if (e.key === '[') {
      const cur = currentDrawTool === 'eraser' ? currentEraserWidth : currentDrawWidth;
      setDrawSize(Math.max(2, cur - 3));
    } else if (e.key === ']') {
      const cur = currentDrawTool === 'eraser' ? currentEraserWidth : currentDrawWidth;
      setDrawSize(Math.min(100, cur + 3));
    }
  });

  // Başlangıçta Pan modunu ayarla
  setDrawTool('pan');
}

// ============================================================
// RESİM SÜRÜKLE-BIRAK YÜKLEME
// ============================================================

function setupImageDropZone(elementId) {
  const el = document.getElementById(elementId);
  if (!el) return;

  el.addEventListener('dragover', (e) => {
    e.preventDefault();
    el.style.border = '2px dashed #e74c3c';
    el.style.backgroundColor = 'rgba(231, 76, 60, 0.1)';
  });

  el.addEventListener('dragleave', (e) => {
    e.preventDefault();
    el.style.border = '';
    el.style.backgroundColor = '';
  });

  el.addEventListener('drop', async (e) => {
    e.preventDefault();
    el.style.border = '';
    el.style.backgroundColor = '';

    if (!e.dataTransfer.files || e.dataTransfer.files.length === 0) return;

    const file = e.dataTransfer.files[0];
    if (!file.type.startsWith('image/')) {
      alert(t('alert_images_only', {}, 'Please drag image files only.'));
      return;
    }

    const originalPlaceholder = el.placeholder;
    el.value = '';
    el.placeholder = t('loading', {}, 'Loading...');
    el.disabled = true;

    const reader = new FileReader();
    reader.readAsDataURL(file);

    reader.onload = async () => {
      try {
        const response = await fetch('/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ image: reader.result, name: file.name })
        });

        const data = await response.json();
        if (data.url) {
          el.value = data.url;
        } else {
          alert(t('alert_image_upload_fail', {}, 'Failed to upload image: ') + (data.error || t('unknown_error', {}, 'Unknown error')));
        }
      } catch (err) {
        console.error('Yükleme hatası:', err);
        alert(t('alert_image_upload_err', {}, 'An error occurred while uploading image.'));
      } finally {
        el.disabled = false;
        el.placeholder = originalPlaceholder;
      }
    };

    reader.onerror = () => {
      alert(t('alert_file_read_err', {}, 'File could not be read!'));
      el.disabled = false;
      el.placeholder = originalPlaceholder;
    };
  });
}

setupImageDropZone('dm-marker-img');
setupImageDropZone('dm-bg-url');
setupImageDropZone('player-token-img');


// ============================================================
// HARİTA KAMERASI: YAKINLAŞTIRMA & KAYDIRMA (ZOOM & PAN CONTROLLER)
// ============================================================

(function initMapCamera() {
  const container = document.getElementById('game-map');
  const content = document.getElementById('map-content');
  if (!container || !content) return;

  // State
  let zoom = 1.0;
  let panX = 0;
  let panY = 0;
  const minZoom = 0.2;
  const maxZoom = 3.5;

  let isPanning = false;
  let panStartX = 0;
  let panStartY = 0;
  let initialPanX = 0;
  let initialPanY = 0;
  let hasMovedPan = false;
  let isSpacePressed = false;

  // DOM Elements
  const btnZoomIn = document.getElementById('btn-zoom-in');
  const btnZoomOut = document.getElementById('btn-zoom-out');
  const btnZoomReset = document.getElementById('btn-zoom-reset');
  const btnZoomFit = document.getElementById('btn-zoom-fit');
  const zoomLevelBadge = document.getElementById('map-zoom-level');

  // Kameranın pozisyon ve ölçeğini map-content'e uygular
  function applyCamera(smooth = false) {
    if (smooth) {
      content.style.transition = 'transform 0.28s cubic-bezier(0.2, 0.9, 0.4, 1)';
      setTimeout(() => { content.style.transition = ''; }, 280);
    } else {
      content.style.transition = '';
    }

    content.style.transform = `translate(${panX}px, ${panY}px) scale(${zoom})`;
    content.style.transformOrigin = '0 0';

    window.__webdnd_zoom = zoom;
    window.__webdnd_panX = panX;
    window.__webdnd_panY = panY;

    // Geniş açıdan bakıldığında (zoom < 1.0) can barları, karanlık barları ve efektlerin okunabilirliği için büyüme çarpanı
    const wideScale = zoom < 1 ? Math.min(3.5, 1 / Math.pow(zoom, 0.85)) : 1.0;
    content.style.setProperty('--zoom-ui-scale', wideScale.toFixed(3));
    content.style.setProperty('--zoom-scale', zoom.toFixed(3));

    if (zoomLevelBadge) {
      zoomLevelBadge.textContent = `${Math.round(zoom * 100)}%`;
    }
  }

  // Nokta odaklı yakınlaştırma
  function zoomAtPoint(factor, clientX, clientY, smooth = false) {
    const rect = container.getBoundingClientRect();
    const mouseX = clientX != null ? clientX - rect.left : rect.width / 2;
    const mouseY = clientY != null ? clientY - rect.top : rect.height / 2;

    const newZoom = Math.min(maxZoom, Math.max(minZoom, zoom * factor));
    if (Math.abs(newZoom - zoom) < 0.001) return;

    // Fare noktasını sabit tutacak şekilde yeni pan pozisyonu
    panX = mouseX - (mouseX - panX) * (newZoom / zoom);
    panY = mouseY - (mouseY - panY) * (newZoom / zoom);
    zoom = newZoom;

    applyCamera(smooth);
  }

  // Haritayı ekrana sığdır / ortala
  function fitMap(smooth = true) {
    const viewW = container.clientWidth;
    const viewH = container.clientHeight;
    const mapW = content.clientWidth || 2000;
    const mapH = content.clientHeight || 1500;
    if (!mapW || !mapH) return;

    const scaleX = (viewW - 40) / mapW;
    const scaleY = (viewH - 40) / mapH;
    zoom = Math.min(1.2, Math.max(minZoom, Math.min(scaleX, scaleY)));
    panX = (viewW - mapW * zoom) / 2;
    panY = (viewH - mapH * zoom) / 2;
    applyCamera(smooth);
  }

  // %100 Orijinal boyuta sıfırla ve ortala
  function resetZoom(smooth = true) {
    zoom = 1.0;
    const viewW = container.clientWidth;
    const viewH = container.clientHeight;
    const mapW = content.clientWidth || 2000;
    const mapH = content.clientHeight || 1500;
    panX = Math.max(0, (viewW - mapW) / 2);
    panY = Math.max(0, (viewH - mapH) / 2);
    applyCamera(smooth);
  }

  // Haritada belirli bir koordinatı merkezleme (Token odaklama için global helper)
  function centerMapOn(mapX, mapY, smooth = true, offsetX = 0, offsetY = 0) {
    const viewW = container.clientWidth;
    const viewH = container.clientHeight;
    panX = (viewW / 2 + offsetX) - mapX * zoom;
    panY = (viewH / 2 + offsetY) - mapY * zoom;
    applyCamera(smooth);
  }
  window.__webdnd_centerMapOn = centerMapOn;
  window.__webdnd_zoom = zoom;
  window.__webdnd_panX = panX;
  window.__webdnd_panY = panY;

  // Fare Tekerleği (Mouse Wheel) ile Zoom
  container.addEventListener('wheel', (e) => {
    // Scroll edilebilir HUD panellerinde (chat, combat track vs.) haritayı zoomlama
    if (e.target.closest('#bg3-combat-bar-container, #bg3-bottom-hotbar, .bg3-cards-wrapper, .modal, .dm-modal-content, #logs, #kenan-turn-info-card, .dice-history-popup')) {
      return;
    }
    e.preventDefault();

    const factor = e.deltaY < 0 ? 1.15 : 0.87;
    zoomAtPoint(factor, e.clientX, e.clientY, false);
  }, { passive: false });

  // Pan Başlatma
  function startPan(clientX, clientY) {
    isPanning = true;
    window.__webdnd_isPanning = true;
    panStartX = clientX;
    panStartY = clientY;
    initialPanX = panX;
    initialPanY = panY;
    hasMovedPan = false;
    container.classList.add('map-is-panning');
  }

  function doPan(clientX, clientY) {
    if (!isPanning) return;
    const dx = clientX - panStartX;
    const dy = clientY - panStartY;
    if (Math.hypot(dx, dy) > 4) {
      hasMovedPan = true;
    }
    panX = initialPanX + dx;
    panY = initialPanY + dy;
    applyCamera(false);
  }

  function stopPan() {
    if (!isPanning) return;
    isPanning = false;
    window.__webdnd_isPanning = false;
    container.classList.remove('map-is-panning');
  }
  window.__webdnd_stopPan = stopPan;

  // Mousedown ile pan başlatma
  container.addEventListener('mousedown', (e) => {
    // Targeting veya Harita Edit Modu aktifken sadece orta tuş veya Space+Sol tık kamera kaydırmasına izin ver
    if ((window.__webdnd_isTargetingActive && window.__webdnd_isTargetingActive()) || window.__webdnd_fog?.isEditorActive?.()) {
      if (e.button === 1 || (e.button === 0 && isSpacePressed)) {
        e.preventDefault();
        startPan(e.clientX, e.clientY);
      }
      return;
    }

    // Yerleştirme (Placement) modu aktifse haritaya tıklandığında token spawn et
    if (pendingPlacementPreset && e.button === 0) {
      const rect = container.getBoundingClientRect();
      const zoom = window.__webdnd_zoom || 1;
      const panX = window.__webdnd_panX || 0;
      const panY = window.__webdnd_panY || 0;
      const mapX = Math.round(((e.clientX - rect.left) - panX) / zoom);
      const mapY = Math.round(((e.clientY - rect.top) - panY) / zoom);
      spawnTokenFromPreset(pendingPlacementPreset, mapX, mapY);
      cancelTokenPlacementMode();
      return;
    }

    // HUD, çizim araç çubuğu, kapı butonları, yüzey kartı, context menu veya tokenlara tıklanıyorsa haritayı kaydırma
    if (e.target.closest('#map-zoom-controls, #map-draw-toolbar, #bg3-sfx-wrap, #bg3-sfx-toggle-btn, #bg3-sfx-popover, #player-token-context-menu, #bg3-surface-inspect-popover, #bg3-surface-draw-bar, #bg3-combat-bar-container, #bg3-bottom-hotbar, #combat-mode-toggle-btn, #dm-aoe-damage-btn, #map-doors-controls, .map-door-btn, .token, .modal')) {
      return;
    }

    // Orta tuş (1) veya Spacebar basılıyken sol tık
    if (e.button === 1 || (e.button === 0 && isSpacePressed)) {
      e.preventDefault();
      startPan(e.clientX, e.clientY);
      return;
    }

    // Sağ tık (2) ile haritayı kaydırma
    if (e.button === 2) {
      startPan(e.clientX, e.clientY);
      return;
    }

    // Sol tık (0) El/Kaydırma aracındayken (ve AoE hedefleme aktif değilse)
    const isAoeActive = document.getElementById('aoe-targeting-layer')?.classList.contains('active');
    const activeTool = typeof window.__webdnd_getCurrentDrawTool === 'function'
      ? window.__webdnd_getCurrentDrawTool()
      : (window.__webdnd_currentDrawTool || 'pan');
    const isPanMode = (activeTool === 'pan');
    if (e.button === 0 && isPanMode && !isAoeActive) {
      startPan(e.clientX, e.clientY);
      return;
    }
  });

  document.addEventListener('mousemove', (e) => {
    if (isPanning) {
      doPan(e.clientX, e.clientY);
    }
  });

  document.addEventListener('mouseup', () => {
    if (isPanning) {
      stopPan();
    }
  });

  // Sağ tık sürükleme yapıldıysa sağ tık menüsünü engelle
  container.addEventListener('contextmenu', (e) => {
    if (hasMovedPan && !e.target.closest('.token, .token-status-badge')) {
      e.preventDefault();
      hasMovedPan = false;
    }
  });

  // Space Tuşu ile Geçici El Aracı
  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && !e.repeat && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
      isSpacePressed = true;
      window.__webdnd_isSpacePressed = true;
      container.classList.add('map-space-held');
    }
  });

  document.addEventListener('keyup', (e) => {
    if (e.code === 'Space') {
      isSpacePressed = false;
      window.__webdnd_isSpacePressed = false;
      container.classList.remove('map-space-held');
    }
  });

  // Dokunmatik (Touch) Cihazlar: 2 Parmak Kaydırma & Pinch Zoom
  let touchStartDist = null;
  let touchStartZoom = 1.0;
  let touchStartMidX = 0;
  let touchStartMidY = 0;

  container.addEventListener('touchstart', (e) => {
    if (e.touches.length === 2) {
      e.preventDefault();
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      touchStartDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      touchStartZoom = zoom;
      touchStartMidX = (t1.clientX + t2.clientX) / 2;
      touchStartMidY = (t1.clientY + t2.clientY) / 2;
      initialPanX = panX;
      initialPanY = panY;
    }
  }, { passive: false });

  container.addEventListener('touchmove', (e) => {
    if (e.touches.length === 2 && touchStartDist) {
      e.preventDefault();
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const currentDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      const pinchFactor = currentDist / touchStartDist;
      const currentMidX = (t1.clientX + t2.clientX) / 2;
      const currentMidY = (t1.clientY + t2.clientY) / 2;

      zoom = Math.min(maxZoom, Math.max(minZoom, touchStartZoom * pinchFactor));
      panX = initialPanX + (currentMidX - touchStartMidX);
      panY = initialPanY + (currentMidY - touchStartMidY);
      applyCamera(false);
    }
  }, { passive: false });

  container.addEventListener('touchend', (e) => {
    if (e.touches.length < 2) {
      touchStartDist = null;
    }
  });

  // Buton Eventleri
  if (btnZoomIn) {
    btnZoomIn.addEventListener('click', () => zoomAtPoint(1.25, null, null, true));
  }
  if (btnZoomOut) {
    btnZoomOut.addEventListener('click', () => zoomAtPoint(0.8, null, null, true));
  }
  if (btnZoomReset) {
    btnZoomReset.addEventListener('click', () => resetZoom(true));
  }
  if (btnZoomFit) {
    btnZoomFit.addEventListener('click', () => fitMap(true));
  }

  // Klavye Kısayolları (Girdi alanları dışında)
  document.addEventListener('keydown', (e) => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;

    if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      zoomAtPoint(1.2, null, null, true);
    } else if (e.key === '-' || e.key === '_') {
      e.preventDefault();
      zoomAtPoint(0.83, null, null, true);
    } else if (e.key === '0') {
      e.preventDefault();
      resetZoom(true);
    } else if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      fitMap(true);
    }
  });

  // İlk açılışta kamera ölçek CSS değişkenlerini başlat
  applyCamera(false);
})();


// Gelecek Fog of War modulu icin harita/kamera entegrasyon kancasi
window.__webdnd_fogHost = {
  getMapContainer: () => document.getElementById('game-map'),
  getMapContent: () => document.getElementById('map-content'),
  getCamera: () => ({
    zoom: window.__webdnd_zoom || 1,
    panX: window.__webdnd_panX || 0,
    panY: window.__webdnd_panY || 0
  }),
  getDrawingCanvasSize: () => ({
    width: canvas ? canvas.width : (typeof gameMap !== 'undefined' && gameMap ? gameMap.clientWidth : 2000),
    height: canvas ? canvas.height : (typeof gameMap !== 'undefined' && gameMap ? gameMap.clientHeight : 1500)
  })
};
