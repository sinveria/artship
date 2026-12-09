import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { mockArts } from '../model/mockArts';
import styles from './HomePage.module.css';

const categories = ['Для вас', 'Иллюстрация', 'Цифровое искусство', 'Фотография', 'Дизайн', 'Концепт-арт'];
const SAVED_KEY = 'artship_mock_saved_arts';

function readSavedIds() {
  try { return JSON.parse(localStorage.getItem(SAVED_KEY) || '[]'); }
  catch { return []; }
}

export function HomePage() {
  const [activeCategory, setActiveCategory] = useState('Для вас');
  const [savedIds, setSavedIds] = useState(readSavedIds);
  const [searchParams] = useSearchParams();
  const query = (searchParams.get('q') || '').toLowerCase();

  const arts = useMemo(() => mockArts.filter((art) => {
    const matchesCategory = activeCategory === 'Для вас' || art.category === activeCategory;
    const matchesQuery = !query || `${art.title} ${art.author} ${art.category}`.toLowerCase().includes(query);
    return matchesCategory && matchesQuery;
  }), [activeCategory, query]);

  function toggleSave(id) {
    setSavedIds((current) => {
      const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
      localStorage.setItem(SAVED_KEY, JSON.stringify(next));
      return next;
    });
  }

  return (
    <main className={styles.page}>
      <section className={styles.intro}>
        <div>
          <p className={styles.eyebrow}>ПРОСТРАНСТВО ДЛЯ ТВОРЧЕСТВА</p>
          <h1>Находи идеи.<br /><span>Создавай своё.</span></h1>
          <p className={styles.subtitle}>Открывай работы художников, собирай вдохновение и делись собственным искусством.</p>
        </div>
        <div className={styles.introArt} aria-hidden="true">
          <span className={styles.blobOne} /><span className={styles.blobTwo} />
          <span className={styles.sparkle}>✳</span><span className={styles.introNote}>your next<br />big idea</span>
        </div>
      </section>

      <section className={styles.feedSection}>
        <div className={styles.feedHeading}>
          <div><p className={styles.eyebrow}>ЛЕНТА СООБЩЕСТВА</p><h2>Вдохновение для тебя</h2></div>
          <span className={styles.resultCount}>{arts.length} работ</span>
        </div>
        <div className={styles.categories} role="tablist" aria-label="Категории работ">
          {categories.map((category) => (
            <button key={category} type="button" role="tab" aria-selected={activeCategory === category}
              className={`${styles.category} ${activeCategory === category ? styles.categoryActive : ''}`}
              onClick={() => setActiveCategory(category)}>{category}</button>
          ))}
        </div>

        {arts.length ? (
          <div className={styles.masonry}>
            {arts.map((art) => (
              <article className={styles.artCard} key={art.id}>
                <div className={`${styles.imageWrap} ${styles[art.height]}`}>
                  <img src={art.image} alt={art.title} loading="lazy" />
                  <button type="button" onClick={() => toggleSave(art.id)}
                    className={`${styles.saveButton} ${savedIds.includes(art.id) ? styles.saved : ''}`}
                    aria-label={savedIds.includes(art.id) ? 'Убрать из сохранённого' : 'Сохранить работу'}>
                    {savedIds.includes(art.id) ? '♥' : '♡'}
                  </button>
                </div>
                <div className={styles.cardInfo}>
                  <div className={styles.cardTitleRow}><h3>{art.title}</h3><span>♡ {art.likes}</span></div>
                  <p><Link to={`/profile/${encodeURIComponent(art.author)}`}>@{art.author}</Link></p>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className={styles.empty}><span>⌕</span><h3>Ничего не найдено</h3><p>Попробуй изменить запрос или выбрать другую категорию.</p></div>
        )}
        <p className={styles.mockNotice}>Сейчас отображаются демонстрационные работы. Подключение API добавим отдельным этапом.</p>
      </section>
    </main>
  );
}
