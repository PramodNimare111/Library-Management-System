import React from 'react'
import './WelcomeBox.css'

const ITEMS = [
    "Reserve online",
    "10-day loan period",
    "Auto-release on missed pickups",
    "No reward points — fair overdue penalties only",
    "One issued + one reserved book per member",
    "New arrivals every week",
]

function WelcomeBox() {
    return (
        <div className="welcome-box" aria-label="Library highlights">
            <div className="welcome-track">
                {[0, 1].map((copy) => (
                    <div className="welcome-group" key={copy} aria-hidden={copy === 1}>
                        {ITEMS.map((item, index) => (
                            <span className="welcome-item" key={item}>
                                {item}
                                <span className="welcome-star">✦</span>
                                {index === ITEMS.length - 1 && null}
                            </span>
                        ))}
                    </div>
                ))}
            </div>
        </div>
    )
}

export default WelcomeBox
