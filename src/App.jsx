/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { 
  Lock, 
  Unlock, 
  Clock, 
  Trash2, 
  Plus, 
  RefreshCw, 
  LogOut, 
  User, 
  ShieldAlert, 
  CheckCircle
} from 'lucide-react';

const CLEARANCE_VALUES = {
  'LEVEL_1': 1,
  'LEVEL_2': 2,
  'LEVEL_3': 3,
};

export default function App() {
  const [user, setUser] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(Date.now());

  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  const [taskDescription, setTaskDescription] = useState('');
  const [taskClearance, setTaskClearance] = useState('LEVEL_1');
  const [creationError, setCreationError] = useState('');
  const [creationSuccess, setCreationSuccess] = useState('');

  const [actionError, setActionError] = useState('');

  const apiFetch = async (url, options = {}) => {
    options.credentials = 'include';
    if (options.body && !options.headers) {
      options.headers = {
        'Content-Type': 'application/json'
      };
    }
    const response = await fetch(url, options);
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `Error ${response.status}`);
    }
    return response.json();
  };

  const checkSession = async () => {
    try {
      const data = await apiFetch('/api/auth/me');
      if (data.user) {
        setUser(data.user);
        await fetchTasks();
      }
    } catch (err) {
      console.log('No active session.');
    } finally {
      setLoading(false);
    }
  };

  const fetchTasks = async () => {
    try {
      const data = await apiFetch('/api/nexus/tasks');
      setTasks(data.tasks || []);
      setActionError('');
    } catch (err) {
      console.error('Failed to fetch tasks:', err);
      setActionError(err.message || 'Unable to update the tasks list.');
    }
  };

  useEffect(() => {
    checkSession();

    const interval = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (user) {
      const taskRefreshInterval = setInterval(() => {
        fetchTasks();
      }, 5000);
      return () => clearInterval(taskRefreshInterval);
    }
  }, [user]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    if (!loginUsername.trim() || !loginPassword.trim()) {
      setLoginError('Please enter both username and password.');
      return;
    }

    try {
      const data = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          username: loginUsername.trim(),
          password: loginPassword.trim()
        })
      });
      setUser(data.user);
      setLoginUsername('');
      setLoginPassword('');
      const tasksData = await apiFetch('/api/nexus/tasks');
      setTasks(tasksData.tasks || []);
    } catch (err) {
      setLoginError(err.message || 'Login failed. Please verify credentials.');
    }
  };

  const handleLogout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch (err) {
      console.error('Logout error on server:', err);
    } finally {
      setUser(null);
      setTasks([]);
      setCreationError('');
      setCreationSuccess('');
      setActionError('');
    }
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    setCreationError('');
    setCreationSuccess('');
    setActionError('');

    if (!taskDescription.trim()) {
      setCreationError('Task description cannot be empty.');
      return;
    }

    try {
      await apiFetch('/api/nexus/tasks', {
        method: 'POST',
        body: JSON.stringify({
          description: taskDescription.trim(),
          clearanceRequired: taskClearance
        })
      });
      setTaskDescription('');
      setCreationSuccess('Task successfully saved to the board.');
      await fetchTasks();
    } catch (err) {
      setCreationError(err.message || 'Failed to create task.');
    }
  };

  const handleDeleteTask = async (id) => {
    setActionError('');
    try {
      await apiFetch(`/api/nexus/tasks/${id}`, {
        method: 'DELETE'
      });
      await fetchTasks();
    } catch (err) {
      setActionError(err.message || 'Failed to delete task.');
    }
  };

  const hasClearance = (required) => {
    if (!user) return false;
    return CLEARANCE_VALUES[user.clearance] >= CLEARANCE_VALUES[required];
  };

  const getCountdownString = (expirationTimestamp) => {
    const diff = expirationTimestamp - now;
    if (diff <= 0) {
      return 'Expired';
    }
    const totalSeconds = Math.floor(diff / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  };

  const fillCredentials = (username) => {
    setLoginUsername(username);
    setLoginPassword(username);
    setLoginError('');
  };

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f1f5f9' }}>
        <div style={{ textAlign: 'center', color: '#64748b' }}>
          <RefreshCw className="animate-spin" style={{ width: '28px', height: '28px', marginBottom: '12px' }} />
          <p style={{ fontSize: '14px', fontWeight: '500' }}>Loading system data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="app-container">
      
      {}
      <header className="header">
        <div className="header-content">
          <div className="logo-section">
            <div className="logo-dot"></div>
            <div>
              <h1 className="logo-title">ChronoSync Board</h1>
              <p className="logo-subtitle">Secure Time-Sensitive Task Distribution</p>
            </div>
          </div>

          {user && (
            <div className="user-badge">
              <div className="user-badge-item">
                <User style={{ width: '14px', height: '14px', color: '#64748b' }} />
                <span className="user-badge-label">User:</span>
                <span className="user-badge-value">{user.username}</span>
              </div>
              <div style={{ height: '12px', width: '1px', backgroundColor: '#cbd5e1' }}></div>
              <div className="user-badge-item">
                <span className="user-badge-label">Access:</span>
                <span className={`badge-clearance ${
                  user.clearance === 'LEVEL_3' ? 'badge-level-3' :
                  user.clearance === 'LEVEL_2' ? 'badge-level-2' :
                  'badge-level-1'
                }`}>
                  {user.clearance}
                </span>
              </div>
              <button 
                id="btn-logout"
                onClick={handleLogout}
                className="btn-signout"
              >
                Sign Out
              </button>
            </div>
          )}
        </div>
      </header>

      {}
      <main className="main-content">
        
        {actionError && (
          <div className="alert-box alert-danger">
            <ShieldAlert style={{ width: '16px', height: '16px', color: '#dc2626', flexShrink: 0, marginTop: '2px' }} />
            <div>
              <p className="alert-title">Security Alert</p>
              <p className="alert-desc">{actionError}</p>
            </div>
          </div>
        )}

        {!user ? (
          <div className="login-container">
            <div className="login-card">
              
              <div className="login-header">
                <div className="login-icon-wrapper">
                  <Lock style={{ width: '20px', height: '20px' }} />
                </div>
                <h2 className="login-title">ChronoSync Authorization</h2>
                <p className="login-subtitle">Please sign in to access the active task board</p>
              </div>

              {loginError && (
                <div className="alert-box alert-danger" style={{ marginBottom: '16px', padding: '8px 12px' }}>
                  <ShieldAlert style={{ width: '16px', height: '16px', color: '#dc2626', flexShrink: 0 }} />
                  <span style={{ fontSize: '12px' }}>{loginError}</span>
                </div>
              )}

              <form onSubmit={handleLogin}>
                <div className="form-group">
                  <label className="form-label">Username</label>
                  <input 
                    id="input-username"
                    type="text" 
                    value={loginUsername}
                    onChange={(e) => setLoginUsername(e.target.value)}
                    placeholder="Enter username"
                    className="form-input"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Password</label>
                  <input 
                    id="input-password"
                    type="password" 
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter password"
                    className="form-input"
                  />
                </div>

                <button 
                  id="btn-login"
                  type="submit"
                  className="btn-primary"
                >
                  Log In
                </button>
              </form>

              {}
              <div className="demo-section">
                <h3 className="demo-section-title">
                  <Unlock style={{ width: '14px', height: '14px', marginRight: '4px', verticalAlign: 'middle' }} />
                  Try demo accounts:
                </h3>
                
                <div className="demo-account-card">
                  <div>
                    <p className="demo-account-name">Administrator</p>
                    <p className="demo-account-clearance">LEVEL 3 Clearance</p>
                  </div>
                  <button 
                    onClick={() => fillCredentials('administrator')}
                    className="btn-autofill"
                  >
                    Autofill
                  </button>
                </div>

                <div className="demo-account-card">
                  <div>
                    <p className="demo-account-name">Contributor</p>
                    <p className="demo-account-clearance">LEVEL 2 Clearance</p>
                  </div>
                  <button 
                    onClick={() => fillCredentials('contributor')}
                    className="btn-autofill"
                  >
                    Autofill
                  </button>
                </div>

                <div className="demo-account-card">
                  <div>
                    <p className="demo-account-name">Member</p>
                    <p className="demo-account-clearance">LEVEL 1 Clearance</p>
                  </div>
                  <button 
                    onClick={() => fillCredentials('member')}
                    className="btn-autofill"
                  >
                    Autofill
                  </button>
                </div>
              </div>

            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', width: '100%' }}>
            
            {}
            <div className="status-bar">
              <span className="status-bar-title">System Status</span>
              
              <div className="status-bar-item">
                <span className="status-bar-label">Database:</span>
                <span className="status-bar-value">
                  <span className="status-dot-green"></span>
                  Local Storage (db.json)
                </span>
              </div>

              <div className="status-bar-item">
                <span className="status-bar-label">Security mode:</span>
                <span className="status-bar-value">
                  <span className="status-dot-green"></span>
                  HTTP-Only Cookies
                </span>
              </div>

              <div className="status-bar-item">
                <span className="status-bar-label">Connection state:</span>
                <span className="status-val-active" style={{ fontSize: '12px', margin: 0 }}>Active</span>
              </div>
            </div>

            <div className="dashboard-grid">
              
              {}
              <div className="task-board">
                
                <div className="board-header">
                  <h3 className="board-title">Active Tasks Board</h3>
                </div>

                {tasks.length === 0 ? (
                  <div className="no-tasks">
                    <Clock style={{ width: '32px', height: '32px', color: '#cbd5e1', margin: '0 auto 8px auto' }} />
                    <p className="no-tasks-title">No Active Tasks</p>
                    <p className="no-tasks-desc">
                      All tasks have either reached their expiration lifespan or none have been submitted yet.
                    </p>
                  </div>
                ) : (
                  <div className="task-grid">
                    {tasks.map((task) => {
                      const countdown = getCountdownString(task.expirationTimestamp);
                      const isNearExpiration = task.expirationTimestamp - now < 60 * 1000;
                      const userHasDeleteClearance = hasClearance(task.clearanceRequired);

                      return (
                        <div 
                          key={task.id} 
                          className={`task-card ${isNearExpiration ? 'task-card-near-exp' : ''}`}
                        >
                          {isNearExpiration && countdown !== 'Expired' && (
                            <div className="task-exp-bar"></div>
                          )}

                          <div>
                            <div className="task-meta">
                              <span className="task-id">{task.id}</span>
                              <span className={`badge-clearance ${
                                task.clearanceRequired === 'LEVEL_3' ? 'badge-level-3' :
                                task.clearanceRequired === 'LEVEL_2' ? 'badge-level-2' :
                                'badge-level-1'
                              }`}>
                                {task.clearanceRequired}
                              </span>
                            </div>

                            <p className="task-description">
                              {task.description}
                            </p>
                          </div>

                          <div className="task-footer">
                            
                            <div className="task-expires-group">
                              <Clock style={{ width: '14px', height: '14px', color: isNearExpiration ? '#dc2626' : '#64748b' }} />
                              <div>
                                <p className="task-expires-label">Expires in</p>
                                <p className={`task-expires-val ${isNearExpiration ? 'near-exp' : ''}`}>
                                  {countdown}
                                </p>
                              </div>
                            </div>

                            <div>
                              {userHasDeleteClearance ? (
                                <button 
                                  onClick={() => handleDeleteTask(task.id)}
                                  className="btn-delete-task"
                                  title="Remove Task"
                                >
                                  <Trash2 style={{ width: '14px', height: '14px' }} />
                                </button>
                              ) : (
                                <div className="task-locked-badge">
                                  <Lock style={{ width: '10px', height: '10px' }} />
                                  <span>Locked</span>
                                </div>
                              )}
                            </div>

                          </div>

                        </div>
                      );
                    })}
                  </div>
                )}

              </div>

              {}
              <div className="sidebar">
                
                {}
                <div className="panel-card">
                  <h3 className="panel-title">
                    <Plus style={{ width: '16px', height: '16px', color: '#64748b' }} />
                    Add New Task
                  </h3>

                  {creationError && (
                    <div className="alert-box alert-danger" style={{ padding: '8px 12px', marginBottom: '12px' }}>
                      <ShieldAlert style={{ width: '16px', height: '16px', color: '#dc2626', flexShrink: 0, marginTop: '2px' }} />
                      <div>
                        <p className="alert-title" style={{ fontSize: '12px' }}>Creation Refused</p>
                        <p style={{ fontSize: '11px', color: '#b91c1c', marginTop: '2px' }}>{creationError}</p>
                      </div>
                    </div>
                  )}

                  {creationSuccess && (
                    <div className="alert-box alert-success" style={{ padding: '8px 12px', marginBottom: '12px' }}>
                      <CheckCircle style={{ width: '16px', height: '16px', color: '#16a34a', flexShrink: 0 }} />
                      <span style={{ fontSize: '12px' }}>{creationSuccess}</span>
                    </div>
                  )}

                  <form onSubmit={handleCreateTask}>
                    <div className="form-group">
                      <label className="form-label">Task description</label>
                      <textarea 
                        id="input-description"
                        value={taskDescription}
                        onChange={(e) => {
                          setTaskDescription(e.target.value);
                          setCreationError('');
                          setCreationSuccess('');
                        }}
                        placeholder="e.g. Inspect reactor core or verify power flow"
                        rows={3}
                        className="form-textarea"
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label">Required Clearance level</label>
                      <select 
                        id="select-clearance"
                        value={taskClearance}
                        onChange={(e) => setTaskClearance(e.target.value)}
                        className="form-select"
                      >
                        <option value="LEVEL_1">LEVEL 1 (All Staff)</option>
                        <option value="LEVEL_2">LEVEL 2 (Contributors & Up)</option>
                        <option value="LEVEL_3">LEVEL 3 (Administrators Only)</option>
                      </select>
                    </div>

                    <div style={{ paddingTop: '6px' }}>
                      <button 
                        id="btn-create-task"
                        type="submit"
                        className="btn-primary"
                        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
                      >
                        <Plus style={{ width: '14px', height: '14px' }} />
                        <span>Post Task (10 Minute Lifetime)</span>
                      </button>
                      <p style={{ fontSize: '11px', color: '#64748b', textAlign: 'center', marginTop: '8px' }}>
                        Note: You must have equal or higher clearance than the task clearance to create it.
                      </p>
                    </div>
                  </form>
                </div>

                {}
                <div className="panel-card" style={{ backgroundColor: '#f8fafc', fontSize: '12px', color: '#475569' }}>
                  <h4 style={{ fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', color: '#334155', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <ShieldAlert style={{ width: '14px', height: '14px', color: '#64748b' }} />
                    Clearance Rules
                  </h4>
                  <p style={{ marginBottom: '8px' }}>
                    Our security model enforces authorization on the server:
                  </p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '11px', marginBottom: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ width: '6px', height: '6px', backgroundColor: '#dc2626', borderRadius: '50%' }}></span>
                      <span><strong style={{ color: '#1e293b' }}>LEVEL 3:</strong> Access to write/delete all tasks.</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ width: '6px', height: '6px', backgroundColor: '#d97706', borderRadius: '50%' }}></span>
                      <span><strong style={{ color: '#1e293b' }}>LEVEL 2:</strong> Access to write/delete LEVEL 1 & 2.</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ width: '6px', height: '6px', backgroundColor: '#2563eb', borderRadius: '50%' }}></span>
                      <span><strong style={{ color: '#1e293b' }}>LEVEL 1:</strong> Access to write/delete LEVEL 1 only.</span>
                    </div>
                  </div>
                  <p style={{ fontSize: '10px', color: '#94a3b8', paddingTop: '6px', borderTop: '1px solid #cbd5e1' }}>
                    Tasks expire exactly 10 minutes after creation. The server sweeps expired tasks automatically.
                  </p>
                </div>

              </div>

            </div>

          </div>
        )}

      </main>

      {}
      <footer className="footer">
        <p>• ChronoSync Task Manager Board •</p>
      </footer>

    </div>
  );
}
