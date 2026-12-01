(() => {
  const carousel = document.getElementById("ogHeroCarousel");
  if (!carousel) return;

  const slidesTrack = carousel.querySelector("[data-og-slides]");
  const dotsWrap = carousel.querySelector("[data-og-dots]");
  const prevBtn = carousel.querySelector("[data-og-prev]");
  const nextBtn = carousel.querySelector("[data-og-next]");
  const progressBar = carousel.querySelector("[data-og-progress]");

  const fallbackSlides = [
    {
      badge: "QG da Comunidade",
      title: "Chat, Mural e Duelo da Semana",
      desc: "Troque ideia com a galera, publique no mural e vote nos duelos que movimentam a Órbita.",
      image: "./og-imagem.jpg",
      cta: "Abrir Comunidade",
      action: { type: "tab", value: "comunidade", subtab: "c-qg" }
    },
    {
      badge: "Desafio PC",
      title: "Monte o melhor PC gamer até R$ 5.000",
      desc: "Inscreva sua build da semana, vote nas melhores configurações e suba na disputa.",
      image: "./og-imagem.jpg",
      cta: "Ir para a Arena",
      action: { type: "tab", value: "arena" }
    },
    {
      badge: "Radar Pop & Games",
      title: "CCXP26, estreias e últimas notícias",
      desc: "Acompanhe os eventos e lançamentos de dezembro e avalie os títulos assim que estrearem.",
      image: "./og-imagem.jpg",
      cta: "Ver Notícias",
      action: { type: "tab", value: "noticias" }
    },
    {
      badge: "Criadores",
      title: "Divulgue seu canal na Órbita",
      desc: "Envie seu canal do YouTube, Twitch ou TikTok para aprovação e faça parte da vitrine.",
      image: "./og-imagem.jpg",
      cta: "Explorar Canais",
      action: { type: "tab", value: "canais" }
    }
  ];

  const slidesData =
    Array.isArray(window.OG_CONTEUDO?.heroSlides) && window.OG_CONTEUDO.heroSlides.length
      ? window.OG_CONTEUDO.heroSlides
      : fallbackSlides;

  let currentIndex = 0;
  let timerId = null;
  let rafId = null;
  let startTime = 0;
  const duration = 5500;
  let isPaused = false;

  function runAction(action) {
    if (!action) return;
    if (action.type === "url" && action.value) {
      window.open(action.value, "_blank", "noopener,noreferrer");
      return;
    }
    if (action.type === "tab" && action.value) {
      const tabBtn = document.querySelector(`nav button[data-go="${action.value}"]`) ||
        document.querySelector(`[data-go="${action.value}"]`);
      if (tabBtn) tabBtn.click();

      if (action.subtab) {
        setTimeout(() => {
          const subBtn = document.querySelector(`[data-ct="${action.subtab}"]`);
          if (subBtn) subBtn.click();
        }, 80);
      }
    }
  }

  function render() {
    slidesTrack.innerHTML = slidesData
      .map((item, idx) => `
        <article class="og-slide ${idx === currentIndex ? "is-active" : ""}" aria-hidden="${idx !== currentIndex}">
          <div class="og-slide-bg" style="background-image:url('${item.image || "./og-imagem.jpg"}')"></div>
          <div class="og-slide-overlay"></div>
          <div class="og-slide-content">
            ${item.badge ? `<span class="og-slide-badge">${item.badge}</span>` : ""}
            <h2 class="og-slide-title">${item.title}</h2>
            <p class="og-slide-desc">${item.desc || ""}</p>
            ${item.cta ? `<button type="button" class="btn" data-og-cta="${idx}">${item.cta}</button>` : ""}
          </div>
        </article>
      `)
      .join("");

    dotsWrap.innerHTML = slidesData
      .map((_, idx) => `
        <button
          type="button"
          class="og-dot ${idx === currentIndex ? "is-active" : ""}"
          role="tab"
          aria-selected="${idx === currentIndex}"
          aria-label="Ir para slide ${idx + 1}"
          data-og-dot="${idx}"
        ></button>
      `)
      .join("");

    slidesTrack.style.transform = `translate3d(-${currentIndex * 100}%, 0, 0)`;

    slidesTrack.querySelectorAll("[data-og-cta]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-og-cta"));
        runAction(slidesData[idx]?.action);
      });
    });

    dotsWrap.querySelectorAll("[data-og-dot]").forEach((dot) => {
      dot.addEventListener("click", () => {
        goTo(Number(dot.getAttribute("data-og-dot")));
      });
    });
  }

  function stopProgress() {
    clearTimeout(timerId);
    cancelAnimationFrame(rafId);
  }

  function startProgress() {
    stopProgress();
    if (isPaused || slidesData.length <= 1) {
      if (progressBar) progressBar.style.width = "0%";
      return;
    }

    startTime = performance.now();

    const step = (now) => {
      const elapsed = now - startTime;
      const pct = Math.min(100, (elapsed / duration) * 100);
      if (progressBar) progressBar.style.width = `${pct}%`;
      if (elapsed < duration && !isPaused) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    timerId = setTimeout(() => {
      goTo((currentIndex + 1) % slidesData.length);
    }, duration);
  }

  function goTo(index) {
    currentIndex = (index + slidesData.length) % slidesData.length;
    render();
    startProgress();
  }

  prevBtn?.addEventListener("click", () => goTo(currentIndex - 1));
  nextBtn?.addEventListener("click", () => goTo(currentIndex + 1));

  carousel.addEventListener("mouseenter", () => {
    isPaused = true;
    stopProgress();
  });

  carousel.addEventListener("mouseleave", () => {
    isPaused = false;
    startProgress();
  });

  carousel.addEventListener("focusin", () => {
    isPaused = true;
    stopProgress();
  });

  carousel.addEventListener("focusout", () => {
    isPaused = false;
    startProgress();
  });

  let touchStartX = 0;
  carousel.addEventListener("touchstart", (e) => {
    touchStartX = e.changedTouches[0].screenX;
  }, { passive: true });

  carousel.addEventListener("touchend", (e) => {
    const touchEndX = e.changedTouches[0].screenX;
    const diff = touchStartX - touchEndX;
    if (Math.abs(diff) > 45) {
      if (diff > 0) goTo(currentIndex + 1);
      else goTo(currentIndex - 1);
    }
  }, { passive: true });

  render();
  startProgress();
})();
