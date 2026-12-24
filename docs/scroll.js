// Reading position stays available with reduced motion and without GSAP.
(() => {
  const main = document.querySelector('main');
  const article = main.querySelector('article.markdown, article.prose');
  const content = article || main.querySelector(':is([data-page="notes"], [data-page="blog"]) #collection');
  if (!content || (!article && !content.querySelector('a.entry'))) return;

  const meter = document.createElement('div');
  meter.className = 'reading-progress';
  meter.setAttribute('role', 'progressbar');
  meter.innerHTML = '<img src="media/poro.svg" alt="" width="48" height="48"><span aria-hidden="true"></span>';
  const label = meter.querySelector('span');
  i18n.watch(() => meter.setAttribute('aria-label', i18n.t('Reading progress')));
  main.append(meter);

  let frame;
  function update() {
    frame = 0;
    // Finish when the last line is visible, excluding the footer and related links.
    const remaining = content.getBoundingClientRect().bottom - document.documentElement.clientHeight;
    const end = scrollY + remaining;
    if (!article) meter.hidden = end <= 0;
    const fraction = end <= 0 || remaining <= 1 ? 1 : Math.max(0, scrollY / end);
    const percent = fraction === 1 ? 100 : Math.floor(fraction * 100);
    meter.style.setProperty('--progress', fraction);
    if (meter.getAttribute('aria-valuenow') !== String(percent)) {
      meter.setAttribute('aria-valuenow', percent);
      label.textContent = percent + '%';
    }
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  window.addEventListener('pageshow', schedule);
  const resize = new ResizeObserver(schedule);
  resize.observe(main);
  resize.observe(content);
  update();
})();

// The static page stays usable when motion is disabled or either library is unavailable.
(() => {
  const { gsap, ScrollTrigger } = window;
  if (!gsap || !ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);

  const media = gsap.matchMedia();
  media.add(
    {
      wide: '(min-width: 1024px)',
      narrow: '(max-width: 1023px)',
      tablet: '(min-width: 701px) and (max-width: 1023px)',
      reduced: '(prefers-reduced-motion: reduce)',
    },
    ({ conditions }) => {
      if (conditions.reduced) return;
      const { wide } = conditions;
      const distance = wide ? 44 : 21;

      if (document.querySelector('.hero')) {
        if (wide) {
          gsap.fromTo(
            '.scroll-cue i',
            { opacity: 0.17 },
            {
              opacity: 1,
              duration: 0.42,
              ease: 'sine.inOut',
              stagger: { each: 0.19, repeat: 5, yoyo: true },
              scrollTrigger: {
                trigger: '.hero',
                start: -1,
                end: 'bottom 45%',
                toggleActions: 'play pause resume reset',
              },
            }
          );
        }

        gsap.from('.hero__text > h1, .hero__lead, .hero .btn-row', {
          opacity: 0.45,
          y: 22,
          stagger: 0.075,
          duration: 0.65,
          ease: 'power3.out',
        });
        gsap.from('.showcase [role=tabpanel]', {
          y: distance,
          ease: 'power1.out',
          scrollTrigger: { trigger: '.tabs', start: 'top 90%', end: 'bottom 30%', scrub: 0.32 },
        });
      } else {
        gsap.from('main h1:not(.markdown *)', { y: 22, opacity: 0.45, duration: 0.55, ease: 'power3.out' });
      }
      for (const heading of document.querySelectorAll('main h2')) {
        if (heading.closest('.markdown, .note-group')) continue;
        gsap.from(heading, {
          y: distance * 0.65,
          opacity: 0.28,
          duration: 0.64,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: heading.parentElement,
            start: 'clamp(top 91%)',
            toggleActions: 'play none none reset',
          },
        });
      }
      if (document.querySelector('#avatar:not([src$="captain.png"])'))
        gsap.from('#avatar', {
          y: distance,
          rotation: -10,
          scale: 0.72,
          duration: 0.75,
          ease: 'back.out(1.45)',
          scrollTrigger: {
            trigger: '#about',
            start: 'clamp(top 85%)',
            toggleActions: 'play none none reset',
          },
        });
      gsap.from('.signature > span', {
        y: distance * 1.6,
        stagger: 0.12,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: '.signature',
          // The shorter footer needs the full distance from entering the viewport to the page end.
          start: 'clamp(top bottom)',
          end: 'max',
          scrub: 0.28,
        },
      });
      gsap.from('.sunset i', {
        scaleX: 0,
        transformOrigin: 'left center',
        stagger: 0.08,
        duration: 0.55,
        ease: 'power2.out',
        scrollTrigger: { trigger: '.sunset', start: 'clamp(top 99%)', toggleActions: 'play none none reset' },
      });

      // Switching between projects and notes can shift all subsequent sections.
      let frame;
      const resize = new ResizeObserver(() => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => ScrollTrigger.refresh());
      });
      for (const el of document.querySelectorAll('main > section, footer')) resize.observe(el);
      return () => {
        resize.disconnect();
        cancelAnimationFrame(frame);
      };
    }
  );
})();
