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

      // The path uses the same coordinates as the square chalkboard artwork.
      const chalk = document.querySelector('.chalk');
      if (chalk) {
        const path = chalk.querySelector('path');
        const dot = chalk.querySelector('.chalk-dot');
        const length = path.getTotalLength();
        gsap.set(path, { strokeDasharray: length, strokeDashoffset: length });
        gsap.set(chalk, { autoAlpha: 1 });
        const placeDot = (progress) => {
          const { x, y } = path.getPointAtLength(length * progress);
          dot.setAttribute('transform', 'translate(' + x + ' ' + y + ')');
        };
        placeDot(0);
        gsap.to(path, {
          strokeDashoffset: 0,
          ease: 'none',
          onUpdate() {
            placeDot(this.progress());
          },
          scrollTrigger: {
            trigger: '.hero',
            start: 'top top',
            end: wide ? 'bottom 46%' : 'bottom 29%',
            scrub: 0.28,
          },
        });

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
      if (document.querySelector('#avatar'))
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
      gsap.from('.signature > *', {
        y: distance * 1.6,
        stagger: 0.12,
        ease: 'power2.out',
        scrollTrigger: { trigger: '.signature', start: 'clamp(top 91%)', end: 'max', scrub: 0.28 },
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
        chalk?.querySelector('.chalk-dot').removeAttribute('transform');
      };
    }
  );
})();
