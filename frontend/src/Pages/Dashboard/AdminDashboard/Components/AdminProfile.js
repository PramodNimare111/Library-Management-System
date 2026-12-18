import React, { useContext, useEffect, useState } from 'react'
import "../AdminDashboard.css"
import "../../MemberDashboard/MemberDashboard.css"
import axios from "axios"
import { AuthContext } from '../../../../Context/AuthContext'

function AdminProfile() {

    const API_URL = process.env.REACT_APP_API_URL
    const { user } = useContext(AuthContext)
    const [adminDetails, setAdminDetails] = useState(null)

    /* Fetch the logged in admin's details */
    useEffect(() => {
        const getAdminDetails = async () => {
            try {
                const response = await axios.get(API_URL + "api/users/getuser/" + user._id)
                setAdminDetails(response.data)
            }
            catch (err) {
                console.log("Error in fetching the admin details")
            }
        }
        if (user?._id) {
            getAdminDetails()
        }
    }, [API_URL, user])

    return (
        <div className="member-profile-content" id="profile@admin">
            <div className="user-details-topbar">
                <img className="user-profileimage" src="./assets/images/Profile.png" alt=""></img>
                <div className="user-info">
                    <p className="user-name">{adminDetails?.userFullName}</p>
                    <p className="user-id">{adminDetails?.userType === "Student" ? adminDetails?.admissionId : adminDetails?.employeeId}</p>
                    <p className="user-email">{adminDetails?.email}</p>
                    <p className="user-phone">{adminDetails?.mobileNumber}</p>
                </div>
            </div>
            <div className="user-details-specific">
                <div className="specific-left">
                    <div className="specific-left-top">
                        <p className="specific-left-topic">
                            <span style={{ fontSize: "18px" }}><b>Age</b></span>
                            <span style={{ fontSize: "16px" }}>{adminDetails?.age}</span>
                        </p>
                        <p className="specific-left-topic">
                            <span style={{ fontSize: "18px" }}><b>Gender</b></span>
                            <span style={{ fontSize: "16px" }}>{adminDetails?.gender}</span>
                        </p>
                    </div>
                    <div className="specific-left-bottom">
                        <p className="specific-left-topic">
                            <span style={{ fontSize: "18px" }}><b>DOB</b></span>
                            <span style={{ fontSize: "16px" }}>{adminDetails?.dob}</span>
                        </p>
                        <p className="specific-left-topic">
                            <span style={{ fontSize: "18px" }}><b>Address</b></span>
                            <span style={{ fontSize: "16px" }}>{adminDetails?.address}</span>
                        </p>
                    </div>
                </div>
                <div className="specific-right">
                    <div className="specific-right-top">
                        <p className="specific-right-topic"><b>Role</b></p>
                        <p style={{ fontSize: "25px", fontWeight: "500", display: "flex", alignItems: "center", justifyContent: "center", marginTop: "15px" }}>
                            {adminDetails?.isAdmin ? "Administrator" : "Member"}
                        </p>
                    </div>
                    <div className="dashboard-title-line"></div>
                    <div className="specific-right-bottom">
                        <p className="specific-right-topic"><b>User Type</b></p>
                        <p style={{ fontSize: "25px", fontWeight: "500", display: "flex", alignItems: "center", justifyContent: "center", marginTop: "15px" }}>
                            {adminDetails?.userType}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default AdminProfile
