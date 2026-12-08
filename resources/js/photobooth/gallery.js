import { renderThumbnail } from './renderer';

/** Gambar thumbnail untuk setiap kartu template + filter kategori. */
document.querySelectorAll('canvas[data-layout]').forEach((canvas) => {
    try {
        const layout = JSON.parse(canvas.dataset.layout);
        renderThumbnail(canvas, layout, 320);
    } catch { /* template rusak: biarkan kosong */ }
});

const chips = document.querySelectorAll('[data-filter]');
chips.forEach((chip) => chip.addEventListener('click', () => {
    chips.forEach((c) => c.classList.toggle('active', c === chip));
    const f = chip.dataset.filter;
    document.querySelectorAll('[data-category]').forEach((card) => {
        card.hidden = !(f === 'all' || card.dataset.category === f);
    });
}));
