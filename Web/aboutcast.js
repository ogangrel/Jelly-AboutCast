(function () {
	'use strict';

	const TMDB_IMG_BASE = ['https:/', 'image.tmdb.org', 't', 'p', 'w342'].join('/');
	const TMDB_WEB_BASE = ['https:/', 'www.themoviedb.org'].join('/');

	const TRANSLATIONS = {
		'en'   : { knownFor: 'Known For', acting: 'Acting', inLibrary: 'In Library', asRole: 'as', episode: 'episode', episodes: 'episodes' },
		'pt-br': { knownFor: 'Conhecido(a) por', acting: 'Atuação', inLibrary: 'Na Biblioteca', asRole: 'como', episode: 'episódio', episodes: 'episódios' },
		'pt'   : { knownFor: 'Conhecido(a) por', acting: 'Representação', inLibrary: 'Na Biblioteca', asRole: 'como', episode: 'episódio', episodes: 'episódios' },
		'es'   : { knownFor: 'Conocido por', acting: 'Interpretación', inLibrary: 'En la biblioteca', asRole: 'como', episode: 'episodio', episodes: 'episodios' },
		'fr'   : { knownFor: 'Connu(e) pour', acting: 'Interprétation', inLibrary: 'Dans la bibliothèque', asRole: 'dans le rôle de', episode: 'épisode', episodes: 'épisodes' },
		'de'   : { knownFor: 'Bekannt für', acting: 'Schauspiel', inLibrary: 'In der Mediathek', asRole: 'als', episode: 'Folge', episodes: 'Folgen' },
		'it'   : { knownFor: 'Conosciuto per', acting: 'Recitazione', inLibrary: 'Nella libreria', asRole: 'nel ruolo di', episode: 'episodio', episodes: 'episodi' },
		'ja'   : { knownFor: '主な出演作', acting: '出演', inLibrary: 'ライブラリ内', asRole: '役:', episode: '話', episodes: '話' },
		'ko'   : { knownFor: '대표작', acting: '출연', inLibrary: '라이브러리 보유', asRole: '역:', episode: '회', episodes: '회' },
		'zh'   : { knownFor: '知名作品', acting: '参演作品', inLibrary: '媒体库中', asRole: '饰', episode: '集', episodes: '集' },
		'ru'   : { knownFor: 'Известность за', acting: 'Актёр', inLibrary: 'В библиотеке', asRole: 'в роли', episode: 'эпизод', episodes: 'эпизодов' }
	};

	function injectStyles() {
		if (document.getElementById('aboutcast-styles')) return;
		const style = document.createElement('style');
		style.id = 'aboutcast-styles';
		style.textContent = `
			.aboutcast-wrapper {
				margin-top: 2em;
				padding: 0 0.6em;
			}
			.aboutcast-section {
				margin-bottom: 2.4em;
			}
			.aboutcast-header {
				display: flex;
				align-items: center;
				justify-content: space-between;
				margin-bottom: 1em;
			}
			.aboutcast-header h2 {
				margin: 0;
				font-size: 1.35em;
				font-weight: 600;
			}
			.aboutcast-count {
				opacity: 0.65;
				font-size: 0.9em;
				margin-left: 0.5em;
			}
			.aboutcast-knownfor-scroller {
				display: flex;
				gap: 1em;
				overflow-x: auto;
				padding-top: 4px;
				padding-bottom: 0.8em;
				scrollbar-width: thin;
			}
			.aboutcast-card {
				flex: 0 0 150px;
				width: 150px;
				text-decoration: none;
				color: inherit;
				position: relative;
				transition: transform 0.15s ease;
			}
			.aboutcast-card:hover {
				transform: translateY(-4px);
			}
			.aboutcast-poster-wrap {
				position: relative;
				width: 150px;
				height: 225px;
				border-radius: 6px;
				overflow: hidden;
				background: rgba(255, 255, 255, 0.07);
				display: flex;
				align-items: center;
				justify-content: center;
			}
			.aboutcast-poster-wrap img {
				width: 100%;
				height: 100%;
				object-fit: cover;
				display: block;
			}
			.aboutcast-no-poster {
				padding: 1em;
				text-align: center;
				font-size: 0.85em;
				opacity: 0.6;
			}
			.aboutcast-badge {
				position: absolute;
				top: 6px;
				right: 6px;
				padding: 2px 6px;
				border-radius: 4px;
				font-size: 0.7em;
				font-weight: 700;
				text-transform: uppercase;
				letter-spacing: 0.03em;
			}
			.aboutcast-badge-local {
				background: #00a4dc;
				color: #fff;
			}
			.aboutcast-badge-tmdb {
				background: rgba(0, 0, 0, 0.75);
				color: #90cea1;
				border: 1px solid rgba(144, 206, 161, 0.4);
			}
			.aboutcast-card-title {
				margin-top: 0.5em;
				font-weight: 600;
				font-size: 0.92em;
				white-space: nowrap;
				overflow: hidden;
				text-overflow: ellipsis;
			}
			.aboutcast-card-sub {
				font-size: 0.82em;
				opacity: 0.7;
				white-space: nowrap;
				overflow: hidden;
				text-overflow: ellipsis;
			}
			.aboutcast-credits-list {
				background: rgba(255, 255, 255, 0.04);
				border: 1px solid rgba(255, 255, 255, 0.08);
				border-radius: 8px;
				overflow: hidden;
			}
			.aboutcast-credit-row {
				display: grid;
				grid-template-columns: 56px 24px 1fr auto;
				align-items: center;
				gap: 0.6em;
				padding: 0.75em 1em;
				border-bottom: 1px solid rgba(255, 255, 255, 0.06);
				text-decoration: none;
				color: inherit;
				transition: background 0.12s ease;
			}
			.aboutcast-credit-row:last-child {
				border-bottom: none;
			}
			.aboutcast-credit-row:hover {
				background: rgba(255, 255, 255, 0.07);
			}
			.aboutcast-year {
				font-weight: 600;
				text-align: center;
				opacity: 0.85;
				font-variant-numeric: tabular-nums;
			}
			.aboutcast-dot {
				width: 10px;
				height: 10px;
				border-radius: 50%;
				border: 2px solid rgba(255, 255, 255, 0.55);
				margin: 0 auto;
			}
			.aboutcast-credit-row.is-local .aboutcast-dot {
				background: #00a4dc;
				border-color: #00a4dc;
			}
			.aboutcast-role-line {
				display: flex;
				flex-wrap: wrap;
				align-items: center;
				gap: 0.45em;
			}
			.aboutcast-role-title {
				font-weight: 600;
			}
			.aboutcast-role-char {
				opacity: 0.72;
				font-size: 0.92em;
			}
			.aboutcast-episodes {
				opacity: 0.6;
				font-size: 0.85em;
			}
			.aboutcast-pill-local {
				font-size: 0.75em;
				font-weight: 600;
				padding: 2px 8px;
				border-radius: 999px;
				background: rgba(0, 164, 220, 0.2);
				color: #4cc2f1;
				border: 1px solid rgba(0, 164, 220, 0.4);
			}
			.aboutcast-attribution {
				display: flex;
				align-items: center;
				justify-content: flex-end;
				gap: 0.5em;
				font-size: 0.8em;
				opacity: 0.7;
				margin-top: 1em;
				margin-right: 1em;
			}
			.aboutcast-attribution a {
				display: inline-flex;
				align-items: center;
			}
			.aboutcast-credit-row.is-year-break {
				border-top: 2px solid rgba(255, 255, 255, 0.16);
			}
			.aboutcast-type-icon {
				font-size: 1.15em;
				opacity: 0.72;
				flex-shrink: 0;
			}
			.aboutcast-credit-row.is-local .aboutcast-type-icon {
				color: #4cc2f1;
				opacity: 0.95;
			}
			IMG.aboutcast-tmdb-logo {
				height: 22px;
				width: auto;
				object-fit: contain;
				display: block;
			}
		`;
		document.head.appendChild(style);
	}

	function escapeHtml(str) {
		return String(str || '')
			.replace(/&/g, '&amp;')
			.replace(/</g, '&lt;')
			.replace(/>/g, '&gt;')
			.replace(/"/g, '&quot;');
	}

	function getUiLang() {
		const raw = (
			document.documentElement.lang ||
			localStorage.getItem('userDisplayLanguage') ||
			navigator.language ||
			'en'
		).toLowerCase().replace('_', '-');

		if (TRANSLATIONS[raw]) return raw;
		const base = raw.split('-')[0];
		return TRANSLATIONS[base] ? base : 'en';
	}

	function t(key) {
		const lang = getUiLang();
		return (TRANSLATIONS[lang] && TRANSLATIONS[lang][key]) || TRANSLATIONS.en[key] || key;
	}

	function applyNativeFilmographyVisibility(activePage, shouldHide) {
		const targets = activePage.querySelectorAll('#listChildrenCollapsible:not(.hide) .verticalSection:not(.hide)');
		targets.forEach(section => {
			if (section.closest('.aboutcast-wrapper')) return;
			section.style.display = shouldHide ? 'none' : '';
		});
	}

	function toggleNativeFilmography(activePage, shouldHide) {
		applyNativeFilmographyVisibility(activePage, shouldHide);

		// Disconnect any previous observer on this page
		if (activePage._aboutcastObserver) {
			activePage._aboutcastObserver.disconnect();
			activePage._aboutcastObserver = null;
		}

		if (!shouldHide) return;

		// Watch for native shelves that Jellyfin renders asynchronously after viewshow
		const observer = new MutationObserver(() => {
			applyNativeFilmographyVisibility(activePage, true);
		});
		observer.observe(activePage, { childList: true, subtree: true });
		activePage._aboutcastObserver = observer;

		// Stop observing after 4 seconds once initial render settles
		setTimeout(() => {
			if (activePage._aboutcastObserver === observer) {
				observer.disconnect();
				activePage._aboutcastObserver = null;
			}
		}, 4000);
	}

	function getCreditHref(item) {
		if (item.LocalItemId) {
			return `#!/details?id=${encodeURIComponent(item.LocalItemId)}`;
		}
		const type = item.MediaType === 'tv' ? 'tv' : 'movie';
		return `${TMDB_WEB_BASE}/${type}/${encodeURIComponent(item.TmdbId)}`;
	}

	function renderKnownFor(movies, tvShows) {
		const combined = [...movies, ...tvShows]
			.filter(x => x.PosterPath)
			.sort((a, b) => (b.Popularity || 0) - (a.Popularity || 0))
			.slice(0, 10);

		if (!combined.length) return '';

		const cardsHtml = combined.map(item => {
			const href        = getCreditHref(item);
			const isLocal     = Boolean(item.LocalItemId);
			const targetAttr  = isLocal ? '' : ' target="_blank" rel="noopener noreferrer"';
			const tmdbLogoUrl = ApiClient.getUrl('AboutCast/images/tmdb.png');
			const badge       = isLocal
				? `<span class="aboutcast-badge aboutcast-badge-local">${escapeHtml(t('inLibrary'))}</span>`
				: `<span class="aboutcast-badge aboutcast-badge-tmdb"><img class="aboutcast-tmdb-logo" src="${escapeHtml(tmdbLogoUrl)}" alt="TMDB" /></span>`;

			return `
				<a class="aboutcast-card" href="${href}"${targetAttr}>
					<div class="aboutcast-poster-wrap">
						<img src="${TMDB_IMG_BASE}${escapeHtml(item.PosterPath)}" alt="${escapeHtml(item.Title)}" loading="lazy" />
						${badge}
					</div>
					<div class="aboutcast-card-title" title="${escapeHtml(item.Title)}">${escapeHtml(item.Title)}</div>
					<div class="aboutcast-card-sub" title="${escapeHtml(item.Character)}">${escapeHtml(item.Character || item.Year || '')}</div>
				</a>
			`;
		}).join('');

		return `
			<div class="aboutcast-section">
				<div class="aboutcast-header">
					<h2>${escapeHtml(t('knownFor'))}</h2>
				</div>
				<div class="aboutcast-knownfor-scroller">${cardsHtml}</div>
			</div>
		`;
	}

	function mergeAndSortCredits(movies, tvShows) {
		return [...(movies || []), ...(tvShows || [])].sort((a, b) => {
			const aUpcoming = !a.ReleaseDate;
			const bUpcoming = !b.ReleaseDate;
			if (aUpcoming !== bUpcoming) return aUpcoming ? -1 : 1;
			return (b.ReleaseDate || '').localeCompare(a.ReleaseDate || '');
		});
	}

	function renderActingSection(items) {
		if (!items || !items.length) return '';

		let lastYear = null;

		const rowsHtml = items.map(item => {
			const href = getCreditHref(item);
			const isLocal = Boolean(item.LocalItemId);
			const isTv = item.MediaType === 'tv';
			const targetAttr = isLocal ? '' : ' target="_blank" rel="noopener noreferrer"';
			const yearLabel = item.Year || '—';

			const isNewYearGroup = lastYear !== null && lastYear !== yearLabel;
			lastYear = yearLabel;

			const typeIcon = isTv
				? '<span class="material-icons tv aboutcast-type-icon" title="TV Show" aria-hidden="true"></span>'
				: '<span class="material-icons movie aboutcast-type-icon" title="Movie" aria-hidden="true"></span>';
			const epWord = item.EpisodeCount === 1 ? t('episode') : t('episodes');
			const epLabel = item.EpisodeCount
				? `<span class="aboutcast-episodes">(${item.EpisodeCount} ${escapeHtml(epWord)})</span>`
				: '';
			const charLabel = item.Character
				? `<span class="aboutcast-role-char">${escapeHtml(t('asRole'))} ${escapeHtml(item.Character)}</span>`
				: '';
			const localPill = isLocal
				? `<span class="aboutcast-pill-local">${escapeHtml(t('inLibrary'))}</span>`
				: '';

			return `
				<a class="aboutcast-credit-row ${isLocal ? 'is-local' : ''} ${isNewYearGroup ? 'is-year-break' : ''}" href="${href}"${targetAttr}>
					<div class="aboutcast-year">${escapeHtml(yearLabel)}</div>
					<div class="aboutcast-dot"></div>
					<div class="aboutcast-role-line">
						${typeIcon}
						<span class="aboutcast-role-title">${escapeHtml(item.Title)}</span>
						${epLabel}
						${charLabel}
					</div>
					<div>${localPill}</div>
				</a>
			`;
		}).join('');

		return `
			<div class="aboutcast-section">
				<div class="aboutcast-header">
					<h2>${escapeHtml(t('acting'))}<span class="aboutcast-count">(${items.length})</span></h2>
				</div>
				<div class="aboutcast-credits-list">${rowsHtml}</div>
			</div>
		`;
	}

	function mountFilmography(activePage, data) {
		injectStyles();

		const existing = activePage.querySelector('.aboutcast-wrapper');
		if (existing) existing.remove();

		const allCredits  = mergeAndSortCredits(data.Movies, data.TvShows);

		const tmdbLogoUrl = ApiClient.getUrl('AboutCast/images/tmdb.png');
		const container   = document.createElement('div');
		container.className = 'aboutcast-wrapper';
		container.innerHTML = `
			${renderKnownFor(data.Movies || [], data.TvShows || [])}
			${renderActingSection(allCredits)}
			<div class="aboutcast-attribution">
				<span>Filmography data provided by</span>
				<a href="${TMDB_WEB_BASE}/person/${encodeURIComponent(data.TmdbPersonId)}" target="_blank" rel="noopener noreferrer">
					<img class="aboutcast-tmdb-logo" src="${escapeHtml(tmdbLogoUrl)}" alt="TMDB" />
				</a>
			</div>
		`;

		const detailSection = activePage.querySelector('.detailSection')
		                   || activePage.querySelector('.detailPageContent')
		                   || activePage;
		detailSection.appendChild(container);

		toggleNativeFilmography(activePage, Boolean(data.HideNativeFilmography));
	}

	function getPersonIdFromHash() {
		const hash = window.location.hash || '';
		if (!hash.includes('/details')) return null;
		const queryPart = hash.split('?')[1];
		if (!queryPart) return null;
		return new URLSearchParams(queryPart).get('id');
	}

	async function checkActorPage() {
		const itemId = getPersonIdFromHash();
		if (!itemId || !window.ApiClient) return;

		const activePage = document.querySelector('.libraryPage:not(.hide)');
		if (!activePage || activePage.dataset.aboutcastId === itemId) return;

		try {
			const userId = ApiClient.getCurrentUserId();
			const item = await ApiClient.getItem(userId, itemId);
			if (item.Type !== 'Person') return;

			activePage.dataset.aboutcastId = itemId;
			const data = await ApiClient.getJSON(ApiClient.getUrl(`AboutCast/Credits/${itemId}`));
			mountFilmography(activePage, data);
		} catch (err) {
			console.error('[AboutCast] Failed to load credits:', err);
		}
	}

	window.addEventListener('hashchange', () => setTimeout(checkActorPage, 250));
	document.addEventListener('viewshow', () => setTimeout(checkActorPage, 150));
})();
