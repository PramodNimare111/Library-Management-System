import React, { useEffect, useState } from "react";
import axios from "axios";
import "./Stats.css";
import LibraryBooksIcon from '@material-ui/icons/LibraryBooks';
import LocalLibraryIcon from '@material-ui/icons/LocalLibrary';
import BookIcon from '@material-ui/icons/Book';

function Stats() {
    const API_URL = process.env.REACT_APP_API_URL
    const [totalBooks, setTotalBooks] = useState(0)
    const [totalMembers, setTotalMembers] = useState(0)
    const [totalReservations, setTotalReservations] = useState(0)

    useEffect(() => {
        const loadStats = async () => {
            try {
                const [booksRes, membersRes, transactionsRes] = await Promise.all([
                    axios.get(API_URL + "api/books/allbooks"),
                    axios.get(API_URL + "api/users/allmembers"),
                    axios.get(API_URL + "api/transactions/all-transactions")
                ])
                setTotalBooks(booksRes.data.length)
                setTotalMembers(membersRes.data.filter((member) => !member.isAdmin).length)
                setTotalReservations(transactionsRes.data.filter((transaction) => transaction.transactionType === "Reserved").length)
            }
            catch (err) {
                console.log(err)
            }
        }
        loadStats()
    }, [API_URL])

    return (
        <div className='stats'>
            <div className='stats-block'>
                <LibraryBooksIcon className='stats-icon' style={{ fontSize:80 }}/>
                <p className='stats-title'>Total Books</p>
                <p className='stats-count'>{totalBooks}</p>
            </div>
            <div className='stats-block'>
                <LocalLibraryIcon className='stats-icon' style={{ fontSize:80 }}/>
                <p className='stats-title'>Total Members</p>
                <p className='stats-count'>{totalMembers}</p>
            </div>
            <div className='stats-block'>
                <BookIcon className='stats-icon' style={{ fontSize:80 }}/>
                <p className='stats-title'>Reservations</p>
                <p className='stats-count'>{totalReservations}</p>
            </div>
        </div>
    )
}

export default Stats
