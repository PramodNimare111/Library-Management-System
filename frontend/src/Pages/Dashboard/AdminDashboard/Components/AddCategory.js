import React, { useEffect, useState } from 'react'
import "../AdminDashboard.css"
import axios from "axios"

function AddCategory() {

    const API_URL = process.env.REACT_APP_API_URL
    const [categoryName, setCategoryName] = useState("")
    const [categories, setCategories] = useState([])
    const [isLoading, setIsLoading] = useState(false)
    const [message, setMessage] = useState("")

    /* Fetch all the categories */
    const getAllCategories = async () => {
        try {
            const response = await axios.get(API_URL + "api/categories/allcategories")
            setCategories(response.data)
        }
        catch (err) {
            console.log(err)
        }
    }

    useEffect(() => {
        getAllCategories()
    }, [API_URL])

    /* Adding category function */
    const addCategory = async (e) => {
        e.preventDefault()
        if (!categoryName.trim()) {
            setMessage("Category name is required")
            return
        }
        setIsLoading(true)
        setMessage("")
        try {
            await axios.post(API_URL + "api/categories/addcategory", {
                categoryName: categoryName.trim()
            })
            setCategoryName("")
            setMessage("Category added successfully 🎉")
            getAllCategories()
        }
        catch (err) {
            console.log(err)
            setMessage("Unable to add category. Is the backend running?")
        }
        setIsLoading(false)
    }

    return (
        <div>
            <p className="dashboard-option-title">Add a Category</p>
            <div className="dashboard-title-line"></div>
            <form className="addbook-form" onSubmit={addCategory}>
                <label className="addbook-form-label" htmlFor="categoryName">Category Name<span className="required-field">*</span></label><br />
                <input className="addbook-form-input" type="text" name="categoryName" value={categoryName} onChange={(e) => setCategoryName(e.target.value)} required></input><br />
                <input className="addbook-submit" type="submit" value="SUBMIT" disabled={isLoading}></input>
            </form>
            {message && <p style={{ margin: "10px 0 0 0", fontWeight: "bold" }}>{message}</p>}

            <div>
                <p className="dashboard-option-title">All Categories</p>
                <div className="dashboard-title-line"></div>
                <table className="admindashboard-table">
                    <tbody>
                        <tr>
                            <th>S.No</th>
                            <th>Category Name</th>
                            <th>No. of Books</th>
                        </tr>
                        {
                            categories.map((category, index) => {
                                return (
                                    <tr key={category._id}>
                                        <td>{index + 1}</td>
                                        <td>{category.categoryName}</td>
                                        <td>{category.books?.length || 0}</td>
                                    </tr>
                                )
                            })
                        }
                    </tbody>
                </table>
            </div>
        </div>
    )
}

export default AddCategory
