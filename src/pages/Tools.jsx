import { staffLabel } from '../utils/stockMovement';
import SearchableSelect from '../components/SearchableSelect';
import React, { useState, useEffect } from 'react';
import RequiredMark, { RequiredField } from '../components/RequiredMark';
import { useLocation, useNavigate } from 'react-router-dom';
import { PenTool, Clock, Users, Plus, CheckCircle, Search, FileText, FileSpreadsheet, Download, Edit, Trash2, X, Save } from 'lucide-react';
import { exportToPDF } from '../utils/pdfExport';
import { exportToExcel } from '../utils/excelExport';
import { t, formatTime12h } from '../utils/translator';
import api from '../utils/api';
import toast from 'react-hot-toast';

const toolClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23'
});

const laterReturnDate = log =>
  log.returnTime && log.date && log.returnDate > log.date ? log.returnDate : '';

const returnTimeText = (log, separator) => {
  const time = formatTime12h(log.returnTime) || 'Pending';
  const date = laterReturnDate(log);
  return date ? time + separator + date : time;
};

const Tools = () => {
  const location = useLocation();
  const navigate = useNavigate();

  // States for Master Tools
  const [toolsMaster, setToolsMaster] = useState([]);
  const [isAddToolOpen, setIsAddToolOpen] = useState(false);
  const [newToolName, setNewToolName] = useState('');
  const [newToolCode, setNewToolCode] = useState('');
  // Manage Tools Modal
  const [isManageToolsOpen, setIsManageToolsOpen] = useState(false);
  const [editingToolId, setEditingToolId] = useState(null);
  const [editingToolCode, setEditingToolCode] = useState('');
  const [editingToolName, setEditingToolName] = useState('');

  // People assigned to positions in Staff Master
  const [staff, setStaff] = useState([]);

  // States for Tool Issuance Log
  const [toolsLog, setToolsLog] = useState([]);

  // States for Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [filterHelper, setFilterHelper] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const recordsPerPage = 50;

  // States for Issue Form
  const [selectedTool, setSelectedTool] = useState('');
  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [issueTime, setIssueTime] = useState(() => toolClock.format(new Date()));

  // Edit Modal State
  const [editingLog, setEditingLog] = useState(null);
  const [editToolCode, setEditToolCode] = useState('');
  const [editStaffId, setEditStaffId] = useState('');
  const [editIssueTime, setEditIssueTime] = useState('');
  const [editReturnTime, setEditReturnTime] = useState('');
  const [editStatus, setEditStatus] = useState('');

  // Load initial data
  const fetchData = async () => {
    try {
      const [tools, staff, logs] = await Promise.all([
        api.tools.getAllTools(),
        api.staff.getAssignable(),
        api.tools.getAllLogs()
      ]);
      setToolsMaster(tools);
      setStaff(staff);
      setToolsLog(logs);
    } catch (error) {
      console.error('Failed to fetch tools data:', error);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (location.state?.openAddModal) {
      setIsAddToolOpen(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location]);

  // Add New Tool to Master
  const handleAddNewTool = async () => {
    if (!newToolName.trim() || !newToolCode.trim()) {
      alert(t('Please fill all mandatory fields.'));
      return;
    }
    try {
      await api.tools.createTool({
        toolCode: newToolCode.toUpperCase(),
        toolName: newToolName
      });
      await fetchData();
      setNewToolName('');
      setNewToolCode('');
      setIsAddToolOpen(false);
      toast.success('Tool added successfully!');
    } catch (error) {
      toast.error('Failed to add tool: ' + error.message);
    }
  };

  const handleOpenAddTool = () => {
    const nextNum = toolsMaster.length + 1;
    setNewToolCode(`T-${nextNum.toString().padStart(3, '0')}`);
    setIsAddToolOpen(true);
  };

  // Delete Tool from Master
  const handleDeleteTool = async (id, toolName) => {
    if (!window.confirm(`Are you sure you want to delete "${toolName}"? \n\nNote: All logs for this tool will also be deleted.`)) return;
    try {
      await api.tools.deleteTool(id);
      await fetchData();
      toast.success(`"${toolName}" deleted successfully!`);
    } catch (error) {
      toast.error('Failed to delete tool: ' + error.message);
    }
  };

  // Edit Tool Master inline
  const handleStartEditTool = (tool) => {
    setEditingToolId(tool.id);
    setEditingToolCode(tool.toolCode);
    setEditingToolName(tool.toolName);
  };

  const handleSaveToolEdit = async (id) => {
    if (!editingToolCode.trim() || !editingToolName.trim()) {
      toast.error('Tool Code and Name cannot be empty.');
      return;
    }
    try {
      await api.tools.updateTool(id, { toolCode: editingToolCode.toUpperCase(), toolName: editingToolName });
      await fetchData();
      setEditingToolId(null);
      toast.success('Tool updated successfully!');
    } catch (error) {
      toast.error('Failed to update tool: ' + error.message);
    }
  };

  // Issue Tool
  const handleIssueTool = async () => {
    if (!selectedTool || !selectedStaffId || !issueTime) {
      alert(t('Please fill all mandatory fields.'));
      return;
    }
    try {
      await api.tools.issueTool({
        toolCode: selectedTool,
        staffId: selectedStaffId,
        issueTime: issueTime
      });
      await fetchData();
      setSelectedTool('');
      setSelectedStaffId('');
      setIssueTime(toolClock.format(new Date()));
      toast.success('Tool issued successfully!');
    } catch (error) {
      toast.error('Failed to issue tool: ' + error.message);
    }
  };

  // Mark as Returned
  const handleMarkReturned = async (logId) => {
    try {
      const { returnTime, returnDate, status } = await api.tools.returnTool(logId);
      setToolsLog(logs => logs.map(log => log.id === logId ? { ...log, returnTime, returnDate, status } : log));
      toast.success('Marked as returned!');
    } catch (error) {
      toast.error('Failed to return tool: ' + error.message);
    }
  };

  // Open Edit Modal
  const handleOpenEdit = (log) => {
    setEditingLog(log);
    setEditToolCode(log.toolCode);
    setEditStaffId(staff.some(person => person.id === log.staffId) ? log.staffId : 'recorded');
    // Ensure time is in HH:MM format for input type="time"
    const normalizeTime = (t) => {
      if (!t) return '';
      // If already HH:MM, return as-is
      const match = t.match(/^(\d{1,2}):(\d{2})/);
      if (match) return `${match[1].padStart(2, '0')}:${match[2]}`;
      return '';
    };
    setEditIssueTime(normalizeTime(log.issueTime));
    setEditReturnTime(normalizeTime(log.returnTime));
    setEditStatus((log.status || 'ISSUED').toUpperCase());
  };

  // Save Edit
  const handleSaveEdit = async () => {
    try {
      const body = {
        toolCode: editToolCode,
        ...(editStaffId === 'recorded' ? {} : { staffId: editStaffId }),
        issueTime: editIssueTime,
      };
      if (editStatus === 'RETURNED') body.returnTime = editReturnTime || null;
      await api.tools.updateLog(editingLog.id, body);
      await fetchData();
      setEditingLog(null);
      toast.success('Log updated successfully!');
    } catch (error) {
      toast.error('Failed to update: ' + error.message);
    }
  };

  // Delete Log
  const handleDeleteLog = async (id) => {
    if (!window.confirm('Are you sure you want to delete this log?')) return;
    try {
      await api.tools.deleteLog(id);
      await fetchData();
      toast.success('Log deleted successfully!');
    } catch (error) {
      toast.error('Failed to delete: ' + error.message);
    }
  };

  const staffOptions = staff.map(person => (
    <option key={person.id} value={person.id}>{staffLabel(person, staff, true)}</option>
  ));
  const recordedNames = [...new Set(toolsLog.filter(log =>
    !staff.some(person => person.id === log.staffId)).map(log => log.helperName))];
  const filteredLogs = toolsLog.filter(log => {
    const matchesSearch = log.toolName.toLowerCase().includes(searchTerm.toLowerCase()) || log.toolCode.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesHelper = filterHelper === '' || log.staffId === filterHelper ||
      (filterHelper === 'recorded:' + log.helperName && !staff.some(person => person.id === log.staffId));
    const matchesStatus = filterStatus === '' || log.status?.toUpperCase() === filterStatus.toUpperCase();
    return matchesSearch && matchesHelper && matchesStatus;
  });

  const totalPages = Math.ceil(filteredLogs.length / recordsPerPage);
  const indexOfFirst = (currentPage - 1) * recordsPerPage;
  const currentRecords = filteredLogs.slice(indexOfFirst, indexOfFirst + recordsPerPage);

  const handleExportPDF = async () => {
    const tableColumn = ["DATE", "TOOL CODE", "TOOL NAME", "NAME", "OUT TIME", "RETURN TIME", "STATUS"];
    const tableRows = [];
    filteredLogs.forEach(log => {
      tableRows.push([log.date, log.toolCode, log.toolName, log.helperName, formatTime12h(log.issueTime), returnTimeText(log, '\n'), log.status]);
    });
    await exportToPDF("Tools Tracking Report", tableColumn, tableRows, "tools_log.pdf");
  };

  const handleExportExcel = () => {
    const data = filteredLogs.map(log => ({
      "DATE": log.date,
      "TOOL CODE": log.toolCode,
      "TOOL NAME": log.toolName,
      "NAME": log.helperName,
      "OUT TIME": formatTime12h(log.issueTime),
      "RETURN TIME": returnTimeText(log, ' '),
      "STATUS": log.status
    }));
    exportToExcel(data, "ToolsTracking", "tools_log.xlsx");
  };

  return (
    <div className="store-page" style={{ padding: '2rem', fontFamily: 'var(--font-sans)', backgroundColor: 'var(--surface-bg)', minHeight: '100%' }}>

      {/* Edit Modal */}
      {editingLog && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="dialog-panel" style={{ backgroundColor: 'var(--surface-bg)', borderRadius: '16px', padding: '2rem', width: '100%', maxWidth: '480px', boxShadow: '0 20px 60px rgba(0,0,0,0.3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 'bold', color: 'var(--slate-900)' }}>Edit Tool Log</h2>
              <button onClick={() => setEditingLog(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--slate-500)' }}>
                <X size={22} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: 'var(--slate-600)', marginBottom: '0.4rem' }}>{t('Select Tool')}<RequiredMark /></label>
                <SearchableSelect required searchPlaceholder={t('Search tool name or code...')} aria-label={t('Select Tool')} value={editToolCode} onValueChange={setEditToolCode}
                  style={{ width: '100%', padding: '0.65rem', borderRadius: '8px', border: '1px solid var(--border-color)', outline: 'none', backgroundColor: 'var(--surface-bg)', color: 'var(--text-primary)' }}>
                  {toolsMaster.map(tool => (
                    <option key={tool.toolCode} value={tool.toolCode} style={{ backgroundColor: 'var(--surface-bg)', color: 'var(--text-primary)' }}>{tool.toolName} ({tool.toolCode})</option>
                  ))}
                </SearchableSelect>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: 'var(--slate-600)', marginBottom: '0.4rem' }}>{t('Select Name')}<RequiredMark /></label>
                <SearchableSelect required aria-label={t('Select Name')} value={editStaffId} onValueChange={setEditStaffId}
                  style={{ width: '100%', padding: '0.65rem', borderRadius: '8px', border: '1px solid var(--border-color)', outline: 'none', backgroundColor: 'var(--surface-bg)', color: 'var(--text-primary)' }}>
                  {!staff.some(person => person.id === editingLog.staffId) && <option value="recorded">{editingLog.helperName}</option>}
                  {staffOptions}
                </SearchableSelect>
              </div>

              <div className="entry-fields" style={{ display: 'grid', gridTemplateColumns: editStatus?.toUpperCase() === 'RETURNED' ? '1fr 1fr' : '1fr', gap: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: 'var(--slate-600)', marginBottom: '0.4rem' }}>Issue Time<RequiredMark /></label>
                  <input type="time" value={editIssueTime} onChange={e => setEditIssueTime(e.target.value)}
                    style={{ width: '100%', padding: '0.65rem', borderRadius: '8px', border: '1px solid var(--border-color)', outline: 'none', boxSizing: 'border-box' }} />
                </div>
                {editStatus?.toUpperCase() === 'RETURNED' && (
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: 'var(--slate-600)', marginBottom: '0.4rem' }}>Return Time</label>
                    <input type="time" value={editReturnTime} onChange={e => setEditReturnTime(e.target.value)}
                      style={{ width: '100%', padding: '0.65rem', borderRadius: '8px', border: '1px solid var(--border-color)', outline: 'none', boxSizing: 'border-box' }} />
                  </div>
                )}
              </div>

              <div className="form-actions" style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
                <button onClick={() => setEditingLog(null)}
                  style={{ padding: '0.65rem 1.25rem', borderRadius: '8px', border: '1px solid var(--border-color)', backgroundColor: 'transparent', color: 'var(--slate-600)', cursor: 'pointer', fontWeight: '600' }}>
                  Cancel
                </button>
                <button onClick={handleSaveEdit}
                  style={{ padding: '0.65rem 1.5rem', borderRadius: '8px', border: 'none', backgroundColor: 'var(--primary-button)', color: 'white', cursor: 'pointer', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Save size={16} /> Save Changes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 'bold', color: 'var(--slate-900)', margin: 0 }}>{t('Tools Tracking')}</h1>
          <p style={{ color: 'var(--slate-500)', marginTop: '0.25rem' }}>{t('Track borrowed tools and equipment')}</p>
        </div>
        <div className="export-actions tool-actions" style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <button onClick={handleExportPDF} style={{ backgroundColor: 'transparent', color: 'var(--danger-text)', border: '1.5px solid currentColor', padding: '0.4rem 1.25rem', borderRadius: '8px', fontWeight: '500', display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
            <Download size={18} /> PDF
          </button>
          <button onClick={handleExportExcel} style={{ backgroundColor: 'transparent', color: 'var(--success-text)', border: '1.5px solid currentColor', padding: '0.4rem 1.25rem', borderRadius: '8px', fontWeight: '500', display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
            <FileSpreadsheet size={18} /> Excel
          </button>
          <button onClick={() => setIsManageToolsOpen(true)}
            style={{ backgroundColor: 'transparent', color: 'var(--violet-text)', border: '1.5px solid currentColor', padding: '0.65rem 1.25rem', borderRadius: '8px', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
            <Edit size={16} /> Manage Tools ({toolsMaster.length})
          </button>
          <button onClick={handleOpenAddTool}
            style={{ backgroundColor: 'var(--primary-button)', color: '#ffffff', border: 'none', padding: '0.65rem 1.25rem', borderRadius: '8px', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
            <Plus size={18} /> {t('Add New Tool')}
          </button>
        </div>
      </div>

      {/* Add New Tool Inline Form */}
      {isAddToolOpen && (
        <div className="entry-panel tool-form" style={{ backgroundColor: 'var(--info-bg)', padding: '1.5rem', borderRadius: '12px', border: '1px solid var(--border-color)', marginBottom: '2rem', display: 'flex', gap: '1rem', alignItems: 'flex-end' }}>
          <div style={{ flex: '1' }}>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 'bold', color: 'var(--info-text)', marginBottom: '0.5rem' }}>{t('Tool Code')}<RequiredMark /></label>
            <input type="text" value={newToolCode} onChange={e => setNewToolCode(e.target.value)}
              style={{ width: '100%', padding: '0.65rem', borderRadius: '6px', border: '1px solid var(--border-color)', outline: 'none' }} />
          </div>
          <div style={{ flex: '2' }}>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 'bold', color: 'var(--info-text)', marginBottom: '0.5rem' }}>{t('Tool Name')}<RequiredMark /></label>
            <input type="text" placeholder="e.g. Angle Grinder" value={newToolName} onChange={e => setNewToolName(e.target.value)}
              style={{ width: '100%', padding: '0.65rem', borderRadius: '6px', border: '1px solid var(--border-color)', outline: 'none' }} />
          </div>
          <button onClick={handleAddNewTool} style={{ backgroundColor: 'var(--info-button)', color: 'white', border: 'none', padding: '0.65rem 1.5rem', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', height: '42px' }}>
            {t('Save Tool')}
          </button>
          <button onClick={() => setIsAddToolOpen(false)} style={{ backgroundColor: 'transparent', color: 'var(--info-text)', border: 'none', fontWeight: 'bold', cursor: 'pointer', padding: '0.65rem', height: '42px' }}>
            {t('Cancel')}
          </button>
        </div>
      )}

      {/* Manage Tools Modal */}
      {isManageToolsOpen && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div className="dialog-panel" style={{ backgroundColor: 'var(--surface-bg)', borderRadius: '16px', padding: '2rem', width: '100%', maxWidth: '650px', maxHeight: '85vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,0.3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 'bold', color: 'var(--slate-900)' }}>Manage Tools ({toolsMaster.length})</h2>
              <button onClick={() => { setIsManageToolsOpen(false); setEditingToolId(null); }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--slate-500)' }}><X size={22} /></button>
            </div>

            {toolsMaster.length === 0 ? (
              <p style={{ textAlign: 'center', color: 'var(--slate-400)', padding: '2rem' }}>No tools added yet.</p>
            ) : (
              <table className="record-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ backgroundColor: 'var(--table-header-bg)' }}>
                    <th style={{ padding: '0.75rem 1rem', textAlign: 'left', fontSize: '0.82rem', fontWeight: 'bold', color: 'var(--slate-600)', borderBottom: '2px solid var(--border-color)' }}>{t('TOOL CODE')}</th>
                    <th style={{ padding: '0.75rem 1rem', textAlign: 'left', fontSize: '0.82rem', fontWeight: 'bold', color: 'var(--slate-600)', borderBottom: '2px solid var(--border-color)' }}>{t('TOOL NAME')}</th>
                    <th style={{ padding: '0.75rem 1rem', textAlign: 'center', fontSize: '0.82rem', fontWeight: 'bold', color: 'var(--slate-600)', borderBottom: '2px solid var(--border-color)', width: '100px' }}>{t('ACTIONS')}</th>
                  </tr>
                </thead>
                <tbody>
                  {toolsMaster.map(tool => (
                    <tr key={tool.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td data-label={t('TOOL CODE')} style={{ padding: '0.75rem 1rem' }}>
                        {editingToolId === tool.id ? (
                          <RequiredField>
                            <input
                              value={editingToolCode}
                              onChange={e => setEditingToolCode(e.target.value)}
                              style={{ width: '80px', padding: '0.35rem 0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', outline: 'none', fontSize: '0.9rem', backgroundColor: 'var(--surface-bg)', color: 'var(--text-primary)' }}
                            />
                          </RequiredField>
                        ) : (
                          <span style={{ fontWeight: '600', color: 'var(--slate-700)', fontSize: '0.9rem' }}>{tool.toolCode}</span>
                        )}
                      </td>
                      <td data-label={t('TOOL NAME')} style={{ padding: '0.75rem 1rem' }}>
                        {editingToolId === tool.id ? (
                          <RequiredField>
                            <input
                              value={editingToolName}
                              onChange={e => setEditingToolName(e.target.value)}
                              style={{ width: '100%', padding: '0.35rem 0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', outline: 'none', fontSize: '0.9rem', backgroundColor: 'var(--surface-bg)', color: 'var(--text-primary)' }}
                            />
                          </RequiredField>
                        ) : (
                          <span style={{ color: 'var(--text-primary)', fontSize: '0.9rem' }}>{tool.toolName}</span>
                        )}
                      </td>
                      <td data-label={t('ACTIONS')} style={{ padding: '0.75rem 1rem', textAlign: 'center' }}>
                        {editingToolId === tool.id ? (
                          <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center' }}>
                            <button onClick={() => handleSaveToolEdit(tool.id)}
                              style={{ backgroundColor: 'var(--success-button)', color: 'white', border: 'none', borderRadius: '6px', padding: '0.35rem 0.75rem', cursor: 'pointer', fontWeight: '600', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                              <Save size={14} /> Save
                            </button>
                            <button onClick={() => setEditingToolId(null)}
                              style={{ backgroundColor: 'transparent', color: 'var(--slate-500)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '0.35rem 0.6rem', cursor: 'pointer' }}>
                              <X size={14} />
                            </button>
                          </div>
                        ) : (
                          <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center' }}>
                            <button onClick={() => handleStartEditTool(tool)}
                              title="Edit Tool"
                              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--primary-text)', padding: '4px', display: 'flex', alignItems: 'center' }}>
                              <Edit size={16} />
                            </button>
                            <button onClick={() => handleDeleteTool(tool.id, tool.toolName)}
                              title="Delete Tool"
                              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--danger-text)', padding: '4px', display: 'flex', alignItems: 'center' }}>
                              <Trash2 size={16} />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <div style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'flex-end' }}>
              <button onClick={() => { setIsManageToolsOpen(false); setEditingToolId(null); }}
                style={{ padding: '0.6rem 1.5rem', borderRadius: '8px', border: '1px solid var(--border-color)', backgroundColor: 'transparent', color: 'var(--slate-600)', cursor: 'pointer', fontWeight: '600' }}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Issue Tool Form */}
      <div className="entry-panel tool-form" style={{ backgroundColor: 'var(--slate-50)', padding: '1.5rem', borderRadius: '12px', border: '1px solid var(--divider)', marginBottom: '2rem', display: 'flex', gap: '1rem', alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <div style={{ flex: '2', minWidth: '200px' }}>
          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 'bold', color: 'var(--slate-600)', marginBottom: '0.5rem' }}>{t('Select Tool')}<RequiredMark /></label>
          <div style={{ display: 'flex', alignItems: 'center', backgroundColor: 'var(--surface-bg)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '0 0.5rem' }}>
            <PenTool size={18} color='var(--slate-500)' />
            <SearchableSelect required searchPlaceholder={t('Search tool name or code...')} aria-label={t('Select Tool')} value={selectedTool} onValueChange={setSelectedTool}
              style={{ border: 'none', outline: 'none', padding: '0.65rem', width: '100%', fontSize: '0.95rem', backgroundColor: 'transparent' }}>
              <option value="" style={{ backgroundColor: 'var(--surface-bg)', color: 'var(--text-primary)' }}>-- Select Tool --</option>
              {toolsMaster.map(tool => (
                <option key={tool.toolCode} value={tool.toolCode} style={{ backgroundColor: 'var(--surface-bg)', color: 'var(--text-primary)' }}>{tool.toolName} ({tool.toolCode})</option>
              ))}
            </SearchableSelect>
          </div>
        </div>

        <div style={{ flex: '2', minWidth: '200px' }}>
          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 'bold', color: 'var(--slate-600)', marginBottom: '0.5rem' }}>{t('Select Name')}<RequiredMark /></label>
          <div style={{ display: 'flex', alignItems: 'center', backgroundColor: 'var(--surface-bg)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '0 0.5rem' }}>
            <Users size={18} color='var(--slate-500)' />
            <SearchableSelect required aria-label={t('Select Name')} value={selectedStaffId} onValueChange={setSelectedStaffId}
              style={{ border: 'none', outline: 'none', padding: '0.65rem', width: '100%', fontSize: '0.95rem', backgroundColor: 'transparent' }}>
              <option value="" style={{ backgroundColor: 'var(--surface-bg)', color: 'var(--text-primary)' }}>{t('Select Name')}</option>
              {staffOptions}
            </SearchableSelect>
          </div>
        </div>

        <div style={{ flex: '1', minWidth: '150px' }}>
          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 'bold', color: 'var(--slate-600)', marginBottom: '0.5rem' }}>{t('Issue Time')}<RequiredMark /></label>
          <div style={{ display: 'flex', alignItems: 'center', backgroundColor: 'var(--surface-bg)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '0 0.5rem' }}>
            <Clock size={18} color='var(--slate-500)' />
            <input type="time" value={issueTime}
              onChange={e => setIssueTime(e.target.value)}
              style={{ border: 'none', outline: 'none', padding: '0.65rem', width: '100%', fontSize: '0.95rem' }} />
          </div>
        </div>

        <button onClick={handleIssueTool}
          style={{ backgroundColor: 'var(--violet-button)', color: 'white', border: 'none', padding: '0.75rem 1.5rem', borderRadius: '8px', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', height: '42px' }}>
          Issue Tool
        </button>
      </div>

      {/* Filters Section */}
      <div className="record-filters" style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap', marginBottom: '2rem' }}>
        <div style={{ position: 'relative', flex: '1', minWidth: '250px' }}>
          <Search size={18} color='var(--slate-400)' style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
          <input type="text" placeholder="Search tool name or code..." value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{ padding: '0.65rem 1rem 0.65rem 2.5rem', borderRadius: '8px', border: '1px solid var(--border-color)', outline: 'none', width: '100%', backgroundColor: 'var(--surface-bg)', color: 'var(--text-primary)' }} />
        </div>

        <SearchableSelect aria-label={t('All Names')} value={filterHelper} onValueChange={setFilterHelper}
          style={{ padding: '0.65rem 1rem', borderRadius: '8px', border: '1px solid var(--border-color)', outline: 'none', backgroundColor: 'var(--surface-bg)', color: 'var(--text-primary)', minWidth: '200px', cursor: 'pointer' }}>
          <option value="" style={{ backgroundColor: 'var(--surface-bg)', color: 'var(--text-primary)' }}>{t('All Names')}</option>
          {staffOptions}
          {recordedNames.map(name => <option key={name} value={'recorded:' + name}>{name} (recorded)</option>)}
        </SearchableSelect>

        <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}
          style={{ padding: '0.65rem 1rem', borderRadius: '8px', border: '1px solid var(--border-color)', outline: 'none', backgroundColor: 'var(--surface-bg)', color: 'var(--text-primary)', minWidth: '200px', cursor: 'pointer' }}>
          <option value="" style={{ backgroundColor: 'var(--surface-bg)', color: 'var(--text-primary)' }}>All Statuses</option>
          <option value="Issued" style={{ backgroundColor: 'var(--surface-bg)', color: 'var(--text-primary)' }}>Issued (Not Returned)</option>
          <option value="Returned" style={{ backgroundColor: 'var(--surface-bg)', color: 'var(--text-primary)' }}>Returned</option>
        </select>
      </div>

      {/* Tools Log Table */}
      <div style={{ backgroundColor: 'var(--surface-bg)' }}>
        <table className="record-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ backgroundColor: 'var(--slate-50)', borderBottom: '2px solid var(--divider)' }}>
              <th style={{ color: 'var(--slate-600)', padding: '1rem', fontWeight: 'bold', fontSize: '0.85rem' }}>{t('DATE')}</th>
              <th style={{ color: 'var(--slate-600)', padding: '1rem', fontWeight: 'bold', fontSize: '0.85rem' }}>{t('TOOL CODE')}</th>
              <th style={{ color: 'var(--slate-600)', padding: '1rem', fontWeight: 'bold', fontSize: '0.85rem' }}>{t('TOOL NAME')}</th>
              <th style={{ color: 'var(--slate-600)', padding: '1rem', fontWeight: 'bold', fontSize: '0.85rem' }}>{t('NAME')}</th>
              <th style={{ color: 'var(--slate-600)', padding: '1rem', fontWeight: 'bold', fontSize: '0.85rem' }}>{t('OUT TIME')}</th>
              <th style={{ color: 'var(--slate-600)', padding: '1rem', fontWeight: 'bold', fontSize: '0.85rem' }}>{t('RETURN TIME')}</th>
              <th style={{ color: 'var(--slate-600)', padding: '1rem', fontWeight: 'bold', fontSize: '0.85rem', textAlign: 'center' }}>{t('ACTION / STATUS')}</th>
            </tr>
          </thead>
          <tbody>
            {currentRecords.map((log) => (
              <tr key={log.id} style={{ borderBottom: '1px solid var(--divider)' }}>
                <td data-label={t('DATE')} style={{ padding: '1.25rem 1rem', color: 'var(--slate-500)', fontSize: '0.95rem' }}>{log.date}</td>
                <td data-label={t('TOOL CODE')} style={{ padding: '1.25rem 1rem', fontWeight: 'bold', color: 'var(--slate-900)' }}>{log.toolCode}</td>
                <td data-label={t('TOOL NAME')} style={{ padding: '1.25rem 1rem', color: 'var(--slate-700)' }}>{log.toolName}</td>
                <td data-label={t('NAME')} style={{ padding: '1.25rem 1rem', fontWeight: 'bold', color: 'var(--slate-700)' }}>{log.helperName}</td>
                <td data-label={t('OUT TIME')} style={{ padding: '1.25rem 1rem' }}>
                  <span style={{ backgroundColor: 'var(--warning-bg)', color: 'var(--warning-text)', padding: '0.25rem 0.6rem', borderRadius: '4px', fontWeight: 'bold', fontSize: '0.85rem' }}>
                    {formatTime12h(log.issueTime)}
                  </span>
                </td>
                <td data-label={t('RETURN TIME')} style={{ padding: '1.25rem 1rem' }}>
                  {log.returnTime ? (
                    <span style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: '0.25rem' }}>
                      <span style={{ backgroundColor: 'var(--success-bg)', color: 'var(--success-text)', padding: '0.25rem 0.6rem', borderRadius: '4px', fontWeight: 'bold', fontSize: '0.85rem', whiteSpace: 'nowrap' }}>
                        {formatTime12h(log.returnTime)}
                      </span>
                      {laterReturnDate(log) && (
                        <time dateTime={log.returnDate} style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', whiteSpace: 'nowrap' }}>
                          {log.returnDate}
                        </time>
                      )}
                    </span>
                  ) : (
                    <span style={{ color: 'var(--slate-400)', fontStyle: 'italic', fontSize: '0.9rem' }}>Pending...</span>
                  )}
                </td>
                <td data-label={t('ACTION / STATUS')} style={{ padding: '1.25rem 1rem', textAlign: 'center' }}>
                  <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap' }}>
                    {log.status?.toUpperCase() === 'ISSUED' && (
                      <button onClick={() => handleMarkReturned(log.id)}
                        style={{ backgroundColor: 'var(--success-button)', color: 'white', border: 'none', padding: '0.4rem 0.75rem', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.82rem' }}>
                        <CheckCircle size={13} /> Returned
                      </button>
                    )}
                    {log.status?.toUpperCase() === 'RETURNED' && (
                      <span style={{ color: 'var(--success-text)', fontWeight: 'bold', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.85rem' }}>
                        <CheckCircle size={15} /> Returned
                      </span>
                    )}
                    {log.status?.toUpperCase() === 'ISSUED' && (
                      <button onClick={() => handleOpenEdit(log)}
                        title="Edit"
                        style={{ backgroundColor: 'var(--primary-button)', color: 'white', border: 'none', padding: '0.4rem 0.6rem', borderRadius: '6px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}>
                        <Edit size={14} />
                      </button>
                    )}
                    <button onClick={() => handleDeleteLog(log.id)}
                      title="Delete"
                      style={{ backgroundColor: 'var(--danger-button)', color: 'white', border: 'none', padding: '0.4rem 0.6rem', borderRadius: '6px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filteredLogs.length === 0 && (
              <tr>
                <td colSpan="7" style={{ padding: '2rem', textAlign: 'center', color: 'var(--slate-400)' }}>
                  No tools match your current filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>

        {/* Pagination */}
        <div className="record-pagination" style={{ padding: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--slate-500)', fontSize: '0.875rem', borderTop: '1px solid var(--divider)' }}>
          <span>Showing {filteredLogs.length > 0 ? (Math.min(indexOfFirst + recordsPerPage, filteredLogs.length)) - indexOfFirst : 0} of {filteredLogs.length} entries</span>
          <div style={{ display: 'flex', gap: '0.25rem' }}>
            <button onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))} disabled={currentPage === 1}
              style={{ padding: '0.35rem 0.75rem', border: '1px solid var(--divider)', borderRadius: '4px', backgroundColor: currentPage === 1 ? 'var(--slate-50)' : 'var(--surface-bg)', cursor: currentPage === 1 ? 'not-allowed' : 'pointer', color: 'var(--slate-600)' }}>
              Previous
            </button>
            <span style={{ padding: '0.35rem 0.75rem', fontWeight: 'bold', color: 'var(--slate-700)' }}>
              Page {currentPage} of {totalPages || 1}
            </span>
            <button onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))} disabled={currentPage === totalPages || totalPages === 0}
              style={{ padding: '0.35rem 0.75rem', border: '1px solid var(--divider)', borderRadius: '4px', backgroundColor: (currentPage === totalPages || totalPages === 0) ? 'var(--slate-50)' : 'var(--surface-bg)', cursor: (currentPage === totalPages || totalPages === 0) ? 'not-allowed' : 'pointer', color: 'var(--slate-600)' }}>
              Next
            </button>
          </div>
        </div>
      </div>

    </div>
  );
};

export default Tools;
