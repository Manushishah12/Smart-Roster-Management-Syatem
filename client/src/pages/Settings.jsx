
import { useEffect, useState } from "react";
import axios from "axios";
import { User, Shield, Database, RefreshCw, Save } from "lucide-react";

import { API_BASE_URL } from "../services/api";

function Settings({ token }) {
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const fetchAdmin = async () => {
      try {
        const response = await axios.get(`${API_BASE_URL}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` }
        });

        setAdmin(response.data.admin || response.data);
      } catch (error) {
        setMessage("Unable to load account information.");
      } finally {
        setLoading(false);
      }
    };

    fetchAdmin();
  }, [token]);

  if (loading) {
    return <div className="page-loading">Loading settings...</div>;
  }

  return (
    <div className="settings-page">
      <div className="page-heading">
        <div>
          <h1>Settings</h1>
          <p>Manage your account and application information.</p>
        </div>
      </div>

      {message && <div className="settings-message">{message}</div>}

      <div className="settings-section">
        <div className="settings-section-heading">
          <User size={19} />
          <div>
            <h3>Administrator Profile</h3>
            <p>Your account information</p>
          </div>
        </div>

        <div className="settings-fields">
          <div className="settings-field">
            <label>Name</label>
            <div>{admin?.name || "Administrator"}</div>
          </div>

          <div className="settings-field">
            <label>Email address</label>
            <div>{admin?.email || "Not available"}</div>
          </div>

          <div className="settings-field">
            <label>Role</label>
            <div>{admin?.role || "Admin"}</div>
          </div>

          <div className="settings-field">
            <label>Account status</label>
            <div className="settings-active">Active</div>
          </div>
        </div>
      </div>

      <div className="settings-section">
        <div className="settings-section-heading">
          <Shield size={19} />
          <div>
            <h3>Security</h3>
            <p>Authentication and access information</p>
          </div>
        </div>

        <div className="settings-info-row">
          <div>
            <strong>JWT Authentication</strong>
            <p>API requests are protected using secure authentication tokens.</p>
          </div>
          <span className="settings-active">Enabled</span>
        </div>

        <div className="settings-info-row">
          <div>
            <strong>Role-based access</strong>
            <p>Administrative endpoints require an authenticated account.</p>
          </div>
          <span className="settings-active">Enabled</span>
        </div>
      </div>

      <div className="settings-section">
        <div className="settings-section-heading">
          <Database size={19} />
          <div>
            <h3>Application Information</h3>
            <p>RosterFlow system details</p>
          </div>
        </div>

        <div className="settings-info-row">
          <div>
            <strong>Application</strong>
            <p>Smart Roster Management System</p>
          </div>
          <span>RosterFlow</span>
        </div>

        <div className="settings-info-row">
          <div>
            <strong>Database</strong>
            <p>MongoDB with Mongoose</p>
          </div>
          <span className="settings-active">Configured</span>
        </div>

        <div className="settings-info-row">
          <div>
            <strong>Backend API</strong>
            <p>Node.js and Express</p>
          </div>
          <span className="settings-active">Configured</span>
        </div>
      </div>
    </div>
  );
}

export default Settings;
