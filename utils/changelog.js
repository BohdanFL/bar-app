export const CHANGELOG_SECTIONS = [
    { key: 'added', label: 'Нове', tone: 'ready' },
    { key: 'improved', label: 'Покращено', tone: 'pending' },
    { key: 'fixed', label: 'Виправлено', tone: 'preparing' },
];

const UKRAINIAN_MONTHS_GENITIVE = [
    'січня',
    'лютого',
    'березня',
    'квітня',
    'травня',
    'червня',
    'липня',
    'серпня',
    'вересня',
    'жовтня',
    'листопада',
    'грудня',
];

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export const formatChangelogDate = (isoDate) => {
    if (typeof isoDate !== 'string') return '';
    const trimmed = isoDate.trim();
    if (!trimmed) return '';

    const match = ISO_DATE_RE.exec(trimmed);
    if (!match) return trimmed;

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);

    if (month < 1 || month > 12 || day < 1 || day > 31) {
        return trimmed;
    }

    const probe = new Date(Date.UTC(year, month - 1, day));
    if (
        probe.getUTCFullYear() !== year ||
        probe.getUTCMonth() !== month - 1 ||
        probe.getUTCDate() !== day
    ) {
        return trimmed;
    }

    return `${day} ${UKRAINIAN_MONTHS_GENITIVE[month - 1]} ${year}`;
};

export const getVisibleChangeSections = (entry) => {
    const changes = entry?.changes;
    if (!changes || typeof changes !== 'object') return [];

    return CHANGELOG_SECTIONS.reduce((acc, section) => {
        const rawItems = changes[section.key];
        if (!Array.isArray(rawItems)) return acc;

        const items = rawItems
            .map((item) => (typeof item === 'string' ? item.trim() : ''))
            .filter(Boolean);

        if (items.length > 0) {
            acc.push({
                ...section,
                items,
            });
        }
        return acc;
    }, []);
};

export const formatChangelogMarkdown = (entries = []) => {
    const lines = [
        '# Список змін — Притулок бармена',
        '',
        '> Цей файл генерується автоматично з `constants/changelog.js` командою `yarn changelog:md`.',
        '',
    ];

    const list = Array.isArray(entries) ? entries : [];
    for (const entry of list) {
        const version = (entry?.version || '').trim();
        const date = (entry?.date || '').trim();
        const title = (entry?.title || '').trim();

        const headingParts = [`v${version}`];
        if (date) headingParts.push(date);
        if (title) headingParts.push(title);

        lines.push(`## ${headingParts.join(' — ')}`);
        lines.push('');

        const sections = getVisibleChangeSections(entry);
        for (const section of sections) {
            lines.push(`### ${section.label}`);
            for (const item of section.items) {
                lines.push(`- ${item}`);
            }
            lines.push('');
        }
    }

    return `${lines.join('\n').trimEnd()}\n`;
};
