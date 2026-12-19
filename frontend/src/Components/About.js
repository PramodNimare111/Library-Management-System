import React from 'react'
import { Link } from 'react-router-dom'
import './About.css'
import MenuBookIcon from '@material-ui/icons/MenuBook'
import AccessTimeIcon from '@material-ui/icons/AccessTime'
import BookmarkBorderIcon from '@material-ui/icons/BookmarkBorder'
import ArrowForwardIcon from '@material-ui/icons/ArrowForward'

const FEATURES = [
    {
        icon: <MenuBookIcon />,
        title: "A shelf for every curiosity",
        text: "Fiction, technology, history and more — organised so the right book is never far away."
    },
    {
        icon: <BookmarkBorderIcon />,
        title: "Reserve from anywhere",
        text: "Place a hold online, pick your collection date and let the front desk keep it ready for you."
    },
    {
        icon: <AccessTimeIcon />,
        title: "Simple 10-day loans",
        text: "Every issued book gets a full ten days. No confusing paperwork, no hidden rules."
    }
]

function About() {
    return (
        <section className="about-box" id="about">
            <div className="about-inner section-shell">
                <div className="about-media">
                    <div className="about-img-main">
                        <img
                            src="https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1200&q=80"
                            alt="Rows of books on library shelves"
                        />
                    </div>
                    <div className="about-img-small">
                        <img
                            src="https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?auto=format&fit=crop&w=700&q=80"
                            alt="A quiet reading corner"
                        />
                    </div>
                    <div className="about-float-card">
                        <span className="about-float-stamp">Date due</span>
                        <div className="about-float-row">
                            <span className="about-float-number">10</span>
                            <span className="about-float-label">days to read,<br />renew or return</span>
                        </div>
                    </div>
                </div>

                <div className="about-content">
                    <p className="section-kicker">About the library</p>
                    <h2 className="about-title">
                        A quiet corner for <em>curious</em> minds.
                    </h2>
                    <p className="about-text">
                        Libro is the digital front desk of our campus library. We pair a
                        carefully picked physical collection with a fast, friendly borrowing
                        experience — search the catalogue, reserve a title, and collect it on
                        the day that suits you.
                    </p>
                    <p className="about-text">
                        Whether you need a textbook before an exam or a novel to unwind with,
                        the shelves are yours to explore. Tell the librarian what you would
                        love to see next — your suggestions shape every new arrival.
                    </p>

                    <ul className="about-features">
                        {FEATURES.map((feature) => (
                            <li className="about-feature" key={feature.title}>
                                <span className="about-feature-icon">{feature.icon}</span>
                                <div>
                                    <strong>{feature.title}</strong>
                                    <p>{feature.text}</p>
                                </div>
                            </li>
                        ))}
                    </ul>

                    <Link to="/books" className="about-cta">
                        Wander the shelves
                        <ArrowForwardIcon />
                    </Link>
                </div>
            </div>
        </section>
    )
}

export default About
