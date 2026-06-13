(function () {
  function ready(callback) {
    if (document.readyState !== 'loading') {
      callback();
      return;
    }
    document.addEventListener('DOMContentLoaded', callback);
  }

  function setupHero() {
    var slider = document.querySelector('[data-hero-slider]');
    if (!slider) {
      return;
    }
    var slides = Array.prototype.slice.call(slider.querySelectorAll('[data-hero-slide]'));
    var dots = Array.prototype.slice.call(slider.querySelectorAll('[data-hero-dot]'));
    var prev = slider.querySelector('[data-hero-prev]');
    var next = slider.querySelector('[data-hero-next]');
    var current = 0;

    function show(index) {
      current = (index + slides.length) % slides.length;
      slides.forEach(function (slide, slideIndex) {
        slide.classList.toggle('hero-slide-active', slideIndex === current);
      });
      dots.forEach(function (dot, dotIndex) {
        dot.classList.toggle('hero-dot-active', dotIndex === current);
      });
    }

    if (prev) {
      prev.addEventListener('click', function () {
        show(current - 1);
      });
    }

    if (next) {
      next.addEventListener('click', function () {
        show(current + 1);
      });
    }

    dots.forEach(function (dot) {
      dot.addEventListener('click', function () {
        show(Number(dot.getAttribute('data-hero-dot')) || 0);
      });
    });

    window.setInterval(function () {
      show(current + 1);
    }, 5200);
  }

  function setupFilters() {
    var input = document.querySelector('[data-filter-input]');
    var list = document.querySelector('[data-filter-list]');
    if (!input || !list) {
      return;
    }
    var cards = Array.prototype.slice.call(list.querySelectorAll('.movie-card'));
    var buttons = Array.prototype.slice.call(document.querySelectorAll('[data-filter-genre]'));
    var activeGenre = 'all';

    function normalize(value) {
      return String(value || '').trim().toLowerCase();
    }

    function applyFilter() {
      var keyword = normalize(input.value);
      cards.forEach(function (card) {
        var text = normalize([
          card.getAttribute('data-title'),
          card.getAttribute('data-genre'),
          card.getAttribute('data-year'),
          card.getAttribute('data-region')
        ].join(' '));
        var genreText = normalize(card.getAttribute('data-genre'));
        var typeText = normalize(card.textContent);
        var matchKeyword = !keyword || text.indexOf(keyword) > -1 || typeText.indexOf(keyword) > -1;
        var matchGenre = activeGenre === 'all' || genreText.indexOf(normalize(activeGenre)) > -1 || typeText.indexOf(normalize(activeGenre)) > -1;
        card.classList.toggle('is-hidden', !(matchKeyword && matchGenre));
      });
    }

    input.addEventListener('input', applyFilter);
    buttons.forEach(function (button) {
      button.addEventListener('click', function () {
        buttons.forEach(function (item) {
          item.classList.remove('filter-active');
        });
        button.classList.add('filter-active');
        activeGenre = button.getAttribute('data-filter-genre') || 'all';
        applyFilter();
      });
    });
  }

  function setupPlayers() {
    var videos = Array.prototype.slice.call(document.querySelectorAll('[data-player]'));
    videos.forEach(function (video) {
      var shell = video.closest('[data-player-shell]');
      var button = shell ? shell.querySelector('[data-play-button]') : null;
      var playlist = video.getAttribute('data-playlist');
      var attached = false;
      var hlsInstance = null;

      function attach() {
        if (attached || !playlist) {
          return;
        }
        if (video.canPlayType('application/vnd.apple.mpegurl')) {
          video.src = playlist;
        } else if (window.Hls && window.Hls.isSupported()) {
          hlsInstance = new window.Hls({
            enableWorker: true,
            lowLatencyMode: true
          });
          hlsInstance.loadSource(playlist);
          hlsInstance.attachMedia(video);
        } else {
          video.src = playlist;
        }
        attached = true;
      }

      function play() {
        attach();
        if (shell) {
          shell.classList.add('is-playing');
        }
        video.controls = true;
        var promise = video.play();
        if (promise && promise.catch) {
          promise.catch(function () {});
        }
      }

      if (button) {
        button.addEventListener('click', play);
      }

      video.addEventListener('click', function () {
        if (!attached || video.paused) {
          play();
        }
      });

      video.addEventListener('play', function () {
        if (shell) {
          shell.classList.add('is-playing');
        }
      });

      video.addEventListener('emptied', function () {
        if (hlsInstance) {
          hlsInstance.destroy();
          hlsInstance = null;
        }
        attached = false;
      });
    });
  }

  function setupSearchPage() {
    var results = document.querySelector('[data-search-results]');
    var input = document.querySelector('[data-search-box]');
    if (!results || !input || !window.movieSearchIndex) {
      return;
    }

    var params = new URLSearchParams(window.location.search);
    var initialQuery = params.get('q') || '';
    input.value = initialQuery;

    function normalize(value) {
      return String(value || '').trim().toLowerCase();
    }

    function card(movie) {
      return [
        '<a class="movie-card movie-card-normal" href="' + movie.url + '">',
        '  <div class="poster-wrap">',
        '    <img src="' + movie.cover + '" alt="' + escapeHtml(movie.title) + '" loading="lazy">',
        '    <span class="duration-badge">' + movie.duration + '</span>',
        '    <span class="play-chip">播放</span>',
        '  </div>',
        '  <div class="movie-card-body">',
        '    <h3>' + escapeHtml(movie.title) + '</h3>',
        '    <p>' + escapeHtml(movie.description) + '</p>',
        '    <div class="card-meta"><span>' + escapeHtml(movie.genre) + '</span><span>' + escapeHtml(movie.year) + '</span><span>' + escapeHtml(movie.region) + '</span></div>',
        '  </div>',
        '</a>'
      ].join('');
    }

    function escapeHtml(value) {
      return String(value || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function render(query) {
      var keyword = normalize(query);
      if (!keyword) {
        results.innerHTML = '<div class="empty-state">输入关键词后显示匹配内容</div>';
        return;
      }
      var matched = window.movieSearchIndex.filter(function (movie) {
        return normalize([
          movie.title,
          movie.description,
          movie.genre,
          movie.tags,
          movie.year,
          movie.region,
          movie.type
        ].join(' ')).indexOf(keyword) > -1;
      }).slice(0, 120);
      if (!matched.length) {
        results.innerHTML = '<div class="empty-state">没有找到匹配内容</div>';
        return;
      }
      results.innerHTML = '<div class="search-results-grid">' + matched.map(card).join('') + '</div>';
    }

    input.addEventListener('input', function () {
      render(input.value);
    });
    render(initialQuery);
  }

  ready(function () {
    setupHero();
    setupFilters();
    setupPlayers();
    setupSearchPage();
  });
})();
