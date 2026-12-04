(() => {
  const items = [
    { src: "media/disc.png", name: "Disc" },
    { src: "media/book.png", name: "Book" },
    { src: "media/map.png", name: "Map" },
  ];
  const chestOpenDelay = 180;
  const itemRevealDelay = 40;
  const gameFadeDuration = 1000;
  const foundTransitionDelay = 2200;
  const bookBackWarningDelay = 2200;

  function shuffle(values) {
    const shuffled = [...values];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  function initializeTabletNotice() {
    const notice = document.querySelector("#tablet-notice");
    const gameStage = document.querySelector("#game-stage");

    if (!window.matchMedia("(max-width: 700px)").matches) {
      gameStage.inert = false;
      return;
    }

    notice.hidden = false;
    window.setTimeout(() => {
      notice.classList.add("is-leaving");
      const fadeDuration = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches
        ? 0
        : 500;

      window.setTimeout(() => {
        notice.hidden = true;
        gameStage.inert = false;
      }, fadeDuration);
    }, 3000);
  }

  function initializeBackgroundMusic() {
    const music = document.querySelector("#background-audio");
    if (!music) return;

    const targetVolume = 0.3;
    const fadeDuration = 700;
    const introDuration = 8;
    let isStarting = false;
    let hasSkippedIntro = false;
    let startAttempt = 0;

    function skipIntro() {
      if (
        hasSkippedIntro ||
        music.readyState < HTMLMediaElement.HAVE_METADATA
      ) {
        return;
      }

      if (Number.isFinite(music.duration) && music.duration > introDuration) {
        music.currentTime = introDuration;
      }
      hasSkippedIntro = true;
    }

    music.addEventListener("loadedmetadata", skipIntro, { once: true });
    music.addEventListener(
      "error",
      () => console.warn("Unable to load the background music.", music.error),
      { once: true },
    );

    function startMusic(event) {
      const isUserGesture = Boolean(event && event.isTrusted);
      if ((!music.paused && !isStarting) || (isStarting && !isUserGesture)) {
        return;
      }

      const attempt = ++startAttempt;
      isStarting = true;
      skipIntro();
      music.volume = 0;
      music
        .play()
        .then(() => {
          if (attempt !== startAttempt) return;
          isStarting = false;
          document.removeEventListener("click", startMusic, true);

          const startedAt = performance.now();
          const fadeIn = (now) => {
            const progress = Math.min((now - startedAt) / fadeDuration, 1);
            music.volume = targetVolume * progress;
            if (progress < 1 && !music.paused) {
              window.requestAnimationFrame(fadeIn);
            }
          };

          window.requestAnimationFrame(fadeIn);
        })
        .catch((error) => {
          if (attempt !== startAttempt) return;
          isStarting = false;
          console.warn("Unable to start the background music.", error);
        });
    }

    document.addEventListener("click", startMusic, true);
    startMusic();
  }

  function initializeChestOpening() {
    const chests = [...document.querySelectorAll(".spots img")];
    const openAudio = document.querySelector("#chest-open-audio");
    const counter = document.querySelector("#ctr, #counter");
    const gameStage = document.querySelector("#game-stage");
    const customContent = document.querySelector("#custom-content");
    const foundTransition = customContent.querySelector("#found-transition");
    const bookBackWarning = customContent.querySelector("#book-back-warning");
    const itemsPanel = customContent.querySelector("#items-panel");
    const foundItems = [...customContent.querySelectorAll(".found-item")];
    const itemNotice = document.querySelector("#item-notice");
    const nowPlayingNotice = document.querySelector("#now-playing-notice");
    const music = document.querySelector("#background-audio");
    const bookMusic = document.querySelector("#book-audio");
    const playlistVideo = customContent.querySelector("#playlist-cat-video");
    const itemViews = {
      book: customContent.querySelector("#book-view"),
      disc: customContent.querySelector("#disc-view"),
      map: customContent.querySelector("#map-view"),
    };
    const letterPages = [...customContent.querySelectorAll(".letter-page-text")];
    const previousPageButton = customContent.querySelector("#letter-previous");
    const nextPageButton = customContent.querySelector("#letter-next");
    const letterPageNumber = customContent.querySelector("#letter-page-number");
    const chestsWithItems = new Map();
    const selectedChests = shuffle(chests).slice(
      0,
      Math.min(items.length, chests.length),
    );
    const selectedItems = shuffle(items).slice(0, selectedChests.length);
    let found = 0;
    let hasClickedBook = false;
    let noticeTimer;
    let nowPlayingTimer;
    let activeItem = null;
    let backgroundWasMuted = false;
    let bookFadeFrame = 0;
    let currentLetterPage = 0;
    let isChangingLetterPage = false;

    const playPlaylistVideo = () => {
      playlistVideo.muted = true;
      playlistVideo.play().catch((error) => {
        if (error.name !== "AbortError") {
          console.warn("Unable to play the playlist video.", error);
        }
      });
    };

    playlistVideo.addEventListener("pause", () => {
      if (activeItem === "disc") playPlaylistVideo();
    });

    const stopBookMusic = () => {
      window.cancelAnimationFrame(bookFadeFrame);
      bookFadeFrame = 0;
      if (!bookMusic) return;

      bookMusic.pause();
      bookMusic.currentTime = 0;
    };

    const showNowPlayingNotice = () => {
      window.clearTimeout(nowPlayingTimer);
      nowPlayingNotice.hidden = false;
      nowPlayingNotice.classList.remove("is-visible");
      window.requestAnimationFrame(() => {
        nowPlayingNotice.classList.add("is-visible");
      });
      nowPlayingTimer = window.setTimeout(() => {
        nowPlayingNotice.classList.remove("is-visible");
        nowPlayingNotice.hidden = true;
      }, 4200);
    };

    const hideNowPlayingNotice = () => {
      window.clearTimeout(nowPlayingTimer);
      nowPlayingNotice.classList.remove("is-visible");
      nowPlayingNotice.hidden = true;
    };

    const startBookMusic = () => {
      if (music) {
        backgroundWasMuted = music.muted;
        music.muted = true;
      }
      if (!bookMusic) return;

      stopBookMusic();
      bookMusic.volume = 0;
      bookMusic.play().then(() => {
        if (activeItem !== "book") return;

        const targetVolume = 0.18;
        const fadeDuration = 1800;
        const startedAt = performance.now();
        const fadeIn = (now) => {
          if (activeItem !== "book" || bookMusic.paused) {
            bookFadeFrame = 0;
            return;
          }

          const progress = Math.min((now - startedAt) / fadeDuration, 1);
          bookMusic.volume = targetVolume * progress;
          if (progress < 1) {
            bookFadeFrame = window.requestAnimationFrame(fadeIn);
          } else {
            bookFadeFrame = 0;
          }
        };

        bookFadeFrame = window.requestAnimationFrame(fadeIn);
      }).catch((error) => {
        if (error.name !== "AbortError") {
          console.warn("Unable to start the book music.", error);
        }
      });
    };

    const updateLetterNavigation = () => {
      previousPageButton.disabled = currentLetterPage === 0;
      nextPageButton.disabled = currentLetterPage === letterPages.length - 1;
      letterPageNumber.textContent = `${currentLetterPage + 1} / ${letterPages.length}`;
    };

    const changeLetterPage = (nextPage) => {
      if (
        isChangingLetterPage ||
        nextPage < 0 ||
        nextPage >= letterPages.length
      ) {
        return;
      }

      isChangingLetterPage = true;
      const currentPage = letterPages[currentLetterPage];
      currentPage.classList.add("is-fading-out");
      const fadeDuration = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches
        ? 0
        : 250;

      window.setTimeout(() => {
        currentPage.hidden = true;
        currentPage.classList.remove("is-fading-out");
        currentLetterPage = nextPage;

        const nextPageElement = letterPages[currentLetterPage];
        nextPageElement.hidden = false;
        nextPageElement.classList.add("is-fading-in");
        updateLetterNavigation();
        window.requestAnimationFrame(() => {
          nextPageElement.classList.remove("is-fading-in");
          isChangingLetterPage = false;
        });
      }, fadeDuration);
    };

    const showItemView = (itemName) => {
      itemsPanel.hidden = true;
      Object.entries(itemViews).forEach(([name, view]) => {
        view.hidden = name !== itemName;
      });
      activeItem = itemName;

      if (itemName === "book") {
        showNowPlayingNotice();
        startBookMusic();
        letterPages.forEach((page, index) => {
          page.hidden = index !== 0;
          page.classList.remove("is-fading-in", "is-fading-out");
        });
        currentLetterPage = 0;
        updateLetterNavigation();
      }

      if (itemName === "disc") {
        if (music) {
          backgroundWasMuted = music.muted;
          music.muted = false;
          music.volume = 0.3;
          music.play().catch((error) => {
            if (error.name !== "AbortError") {
              console.warn("Unable to start the playlist background music.", error);
            }
          });
        }
        playPlaylistVideo();
      }
    };

    const returnToItems = () => {
      const returningFromBook = activeItem === "book";
      const returningFromDisc = activeItem === "disc";
      if (returningFromBook) {
        hideNowPlayingNotice();
        stopBookMusic();
        if (music) music.muted = backgroundWasMuted;
      } else if (returningFromDisc) {
        if (music) music.muted = backgroundWasMuted;
      }

      Object.values(itemViews).forEach((view) => {
        view.hidden = true;
      });
      activeItem = null;
      if (returningFromDisc) {
        playlistVideo.pause();
      }

      if (!returningFromBook) {
        itemsPanel.hidden = false;
        return;
      }

      itemsPanel.hidden = true;
      bookBackWarning.hidden = false;
      bookBackWarning.focus();
      window.setTimeout(() => {
        bookBackWarning.classList.add("is-leaving");
        const exitDuration = window.matchMedia(
          "(prefers-reduced-motion: reduce)",
        ).matches
          ? 0
          : 350;

        window.setTimeout(() => {
          bookBackWarning.hidden = true;
          bookBackWarning.classList.remove("is-leaving");
          itemsPanel.hidden = false;
          const bookButton = foundItems.find(
            (button) => button.dataset.item === "book",
          );
          if (bookButton) bookButton.focus();
        }, exitDuration);
      }, bookBackWarningDelay);
    };

    previousPageButton.addEventListener("click", () => {
      changeLetterPage(currentLetterPage - 1);
    });
    nextPageButton.addEventListener("click", () => {
      changeLetterPage(currentLetterPage + 1);
    });
    customContent
      .querySelectorAll(".item-back-button")
      .forEach((button) => button.addEventListener("click", returnToItems));
    updateLetterNavigation();

    const showBookFirstNotice = () => {
      itemNotice.hidden = false;
      itemNotice.classList.remove("is-visible");
      window.requestAnimationFrame(() =>
        itemNotice.classList.add("is-visible"),
      );

      window.clearTimeout(noticeTimer);
      noticeTimer = window.setTimeout(() => {
        itemNotice.classList.remove("is-visible");
        itemNotice.hidden = true;
      }, 1800);
    };

    foundItems.forEach((button) => {
      button.addEventListener("click", () => {
        if (button.dataset.item !== "book" && !hasClickedBook) {
          showBookFirstNotice();
          return;
        }

        if (button.dataset.item === "book") {
          hasClickedBook = true;
          window.clearTimeout(noticeTimer);
          itemNotice.classList.remove("is-visible");
          itemNotice.hidden = true;
        }

        foundItems.forEach((itemButton) => {
          const isSelected = itemButton === button;
          itemButton.classList.toggle("is-selected", isSelected);
          itemButton.setAttribute("aria-pressed", String(isSelected));
        });
        showItemView(button.dataset.item);
      });
    });

    selectedChests.forEach((chest, index) => {
      chestsWithItems.set(chest, selectedItems[index]);
    });

    if (counter) counter.textContent = "0";

    chests.forEach((chest) => {
      chest.tabIndex = 0;
      chest.setAttribute("role", "button");
      chest.setAttribute("aria-label", "Closed chest");
      chest.setAttribute("aria-pressed", "false");

      const openChest = () => {
        if (chest.dataset.opened === "true") return;
        chest.dataset.opened = "true";
        chest.setAttribute("aria-label", "Opened chest");
        chest.setAttribute("aria-pressed", "true");
        chest.classList.add("is-opening");

        window.setTimeout(() => {
          chest.src = "media/opened-chest.png";
          chest.alt = "Opened chest";
          chest.classList.remove("is-opening");
          chest.classList.add("is-opened");

          const item = chestsWithItems.get(chest);
          if (!item) return;

          window.setTimeout(() => {
            chest.src = item.src;
            chest.alt = `Found ${item.name}`;
            chest.setAttribute("aria-label", `Found ${item.name}`);
            chest.classList.remove("is-opened");
            chest.classList.add("is-item-revealed");

            found++;
            if (counter) counter.textContent = String(found);

            if (found === selectedChests.length) {
              gameStage.classList.add("is-fading-out");
              const fadeDuration = window.matchMedia(
                "(prefers-reduced-motion: reduce)",
              ).matches
                ? 0
                : gameFadeDuration;

              window.setTimeout(() => {
                gameStage.classList.add("hidden");
                customContent.hidden = false;
                itemsPanel.hidden = true;
                foundTransition.hidden = false;
                window.requestAnimationFrame(() => {
                  customContent.classList.add("is-visible");
                });
                window.setTimeout(() => {
                  foundTransition.classList.add("is-leaving");
                  const exitDuration = window.matchMedia(
                    "(prefers-reduced-motion: reduce)",
                  ).matches
                    ? 0
                    : 350;

                  window.setTimeout(() => {
                    foundTransition.hidden = true;
                    foundTransition.classList.remove("is-leaving");
                    itemsPanel.hidden = false;
                  }, exitDuration);
                }, foundTransitionDelay);
              }, fadeDuration);
            }
          }, itemRevealDelay);
        }, chestOpenDelay);

        if (
          openAudio &&
          (openAudio.getAttribute("src") ||
            openAudio.querySelector("source[src]"))
        ) {
          openAudio.currentTime = 0;
          openAudio.play().catch((error) => {
            console.warn("Unable to play the chest-opening audio.", error);
          });
        }
      };

      chest.addEventListener("click", openChest);
      chest.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openChest();
        }
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      () => {
        initializeTabletNotice();
        initializeBackgroundMusic();
        initializeChestOpening();
      },
      { once: true },
    );
  } else {
    initializeTabletNotice();
    initializeBackgroundMusic();
    initializeChestOpening();
  }
})();
