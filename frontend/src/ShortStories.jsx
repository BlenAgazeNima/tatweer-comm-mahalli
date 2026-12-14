import { useLanguage, t } from './Locale'
const stories = [
  {
    place: 'Liwa', photo: 'NXrN4l2pgFY', title: 'The last footprints',
    opening: 'My brother and I race up the dune. He wins, as usual. I turn around to count the steps between us.',
    ending: 'The wind has already softened the edges of our footprints. By the time we reach the car, the ridge is smooth again. On the drive home he asks who won. I tell him to go back and check.'
  },
  {
    place: 'Al Ain', photo: '8RfNBTKcHJA', title: 'The long way home',
    opening: 'Grandmother knows a shortcut through the palms. It adds twenty minutes to the walk.',
    ending: 'At the first turn she stops to ask a neighbour about his daughter. At the next, a friend passes her a bag of dates. We get home with news of a wedding and enough fruit for everyone. These days I take her shortcut too.'
  },
  {
    place: 'Abu Dhabi', photo: 'S5SQzWdUhoE', title: 'Lights on the water',
    opening: 'On the Corniche, my father points across the water. “That’s where I learned to swim.”',
    ending: 'I try to follow his finger past the reflections. He sketches the shore he remembers in the air, adding a boat, a jetty and the spot where his brothers left their sandals. For a moment I can see both cities.'
  }
]

export function ShortStories() {
  useLanguage()
  return <section className="short-stories">
    <h2 className="section-title">{t("Short stories from Mahalli")}</h2>
    <p>{t("Three fictional moments inspired by places in Abu Dhabi.")}</p>
    <div className="story-shelf">{stories.map(story=><article key={story.place}>
      <header className="story-place">
        <img loading="lazy" src={'/abu-dhabi/'+story.photo+'.jpg'} alt=""/>

      </header>
      <div><small>{t(story.place)}</small><h3>{t(story.title)}</h3><p>{t(story.opening)}</p>
        <details><summary><span className="more">{t("Continue reading")}</span><span className="less">{t("Show less")}</span></summary><p>{t(story.ending)}</p></details>
      </div>
    </article>)}</div>
  </section>
}
