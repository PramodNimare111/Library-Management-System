import React, { useCallback, useEffect, useState } from "react";
import "../AdminDashboard.css";
import axios from "axios";

const errorText = (err, fallback) => {
  const data = err?.response?.data;
  if (typeof data === "string" && data.trim()) return data;
  return fallback;
};

function AddCategory() {
  const API_URL = process.env.REACT_APP_API_URL;
  const [categoryName, setCategoryName] = useState("");
  const [categories, setCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });

  /* Fetch all the categories */
  const getAllCategories = useCallback(async () => {
    try {
      const response = await axios.get(
        API_URL + "api/categories/allcategories"
      );
      setCategories(Array.isArray(response.data) ? response.data : []);
    } catch (err) {
      setMessage({
        type: "error",
        text: "Categories could not be loaded right now.",
      });
    }
  }, [API_URL]);

  useEffect(() => {
    getAllCategories();
  }, [getAllCategories]);

  /* Adding category function */
  const addCategory = async (e) => {
    e.preventDefault();
    if (!categoryName.trim()) {
      setMessage({ type: "error", text: "Category name is required." });
      return;
    }
    setIsLoading(true);
    setMessage({ type: "", text: "" });
    try {
      await axios.post(API_URL + "api/categories/addcategory", {
        categoryName: categoryName.trim(),
      });
      setCategoryName("");
      setMessage({ type: "success", text: "Category added successfully." });
      await getAllCategories();
    } catch (err) {
      setMessage({
        type: "error",
        text: errorText(
          err,
          "Unable to add category. Is the backend running?"
        ),
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div>
      <p className="dashboard-option-title">Add a Category</p>
      <div className="dashboard-title-line"></div>
      <form className="addbook-form" onSubmit={addCategory}>
        <label className="addbook-form-label" htmlFor="categoryName">
          Category Name<span className="required-field">*</span>
        </label>
        <input
          className="addbook-form-input"
          id="categoryName"
          type="text"
          name="categoryName"
          value={categoryName}
          onChange={(e) => setCategoryName(e.target.value)}
          required
        />
        {message.text && (
          <p
            className={`dashboard-feedback ${message.type}`}
            role={message.type === "error" ? "alert" : "status"}
          >
            {message.text}
          </p>
        )}
        <input
          className="addbook-submit"
          type="submit"
          value={isLoading ? "SAVING…" : "SUBMIT"}
          disabled={isLoading}
        />
      </form>

      <div>
        <p className="dashboard-option-title">All Categories</p>
        <div className="dashboard-title-line"></div>
        <table className="admindashboard-table">
          <thead>
            <tr>
              <th>S.No</th>
              <th>Category Name</th>
              <th>No. of Books</th>
            </tr>
          </thead>
          <tbody>
            {categories.length === 0 ? (
              <tr>
                <td className="empty-table-cell" colSpan={3}>
                  No categories yet.
                </td>
              </tr>
            ) : (
              categories.map((category, index) => (
                <tr key={category._id || index}>
                  <td>{index + 1}</td>
                  <td>{category.categoryName}</td>
                  <td>{category.books?.length || 0}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default AddCategory;
