import React from 'react'
import './News.css'
import EmojiEventsIcon from '@material-ui/icons/EmojiEvents'
import HelpOutlineIcon from '@material-ui/icons/HelpOutline'

const COMPETITIONS = [
    {
        tag: "Open now",
        title: "Summer Reading Sprint",
        text: "Read three titles this season and pin a short review to the readers' wall."
    },
    {
        tag: "Design",
        title: "Bookmark Design Contest",
        text: "Design the official library bookmark — the winning entry is printed for every member."
    },
    {
        tag: "Monthly",
        title: "Book Review Challenge",
        text: "Share a 200-word review of any book you borrowed this month and inspire another reader."
    },
    {
        tag: "Teams of 3",
        title: "Literary Quiz Bowl",
        text: "Team up with two friends for the inter-class quiz on stories, authors and first lines."
    }
]

const QUIZZES = [
    {
        tag: "15 min",
        title: "Guess the First Line",
        text: "Five famous opening lines, one timer. How many can you match to the right book?"
    },
    {
        tag: "Thursday",
        title: "Mythology & Folklore",
        text: "A quick trip through gods, heroes and legends from around the world."
    },
    {
        tag: "Weekend",
        title: "Science Fiction Worlds",
        text: "Test your knowledge of classic and modern sci-fi universes."
    },
    {
        tag: "New",
        title: "Audiobook Listeners' Quiz",
        text: "For the readers who prefer a voice in their ears — quotes, narrators and more."
    }
]

function NewsCard({ event, kind }) {
    return (
        <div className={`news-event ${kind === "competition" ? "news-competition-event" : "news-quiz-event"}`}>
            <span className="news-event-tag">{event.tag}</span>
            <h4>{event.title}</h4>
            <p>{event.text}</p>
        </div>
    )
}

function News() {
    return (
        <section className="news-container">
            <div className="section-shell">
                <div className="section-head">
                    <div>
                        <p className="section-kicker">What&rsquo;s on</p>
                        <h2 className="section-heading news-title">
                            Updates &amp; <em>happenings</em>
                        </h2>
                    </div>
                </div>

                <div className="news-data">
                    <div className="news-column">
                        <div className="news-col-head">
                            <span className="news-col-icon competitions">
                                <EmojiEventsIcon />
                            </span>
                            <div>
                                <h3 className="news-subtitle">Competitions</h3>
                                <p className="news-col-sub">Show off your shelf-worthy knowledge</p>
                            </div>
                        </div>
                        <div className="news-list">
                            {COMPETITIONS.map((event) => (
                                <NewsCard event={event} kind="competition" key={event.title} />
                            ))}
                        </div>
                    </div>

                    <div className="news-column">
                        <div className="news-col-head">
                            <span className="news-col-icon quiz">
                                <HelpOutlineIcon />
                            </span>
                            <div>
                                <h3 className="news-subtitle">Online Quiz</h3>
                                <p className="news-col-sub">Short, snappy and open to every member</p>
                            </div>
                        </div>
                        <div className="news-list">
                            {QUIZZES.map((event) => (
                                <NewsCard event={event} kind="quiz" key={event.title} />
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </section>
    )
}

export default News
