import ItemThumbnail from '../components/ItemThumbnail';
import KitOutForm from '../components/KitOutForm';
import SearchableSelect from '../components/SearchableSelect';
import React, { useState, useEffect } from 'react';
import RequiredMark from '../components/RequiredMark';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Plus, Search, Calendar, Clock, Hash, Tag, Layers, ArrowUpDown, Send, Users, Save, X, FileText, FileSpreadsheet, Edit, Trash2, Eye, Download } from 'lucide-react';
import { exportToPDF } from '../utils/pdfExport';
import { exportToExcel } from '../utils/excelExport';
import { t, formatTime12h } from '../utils/translator';
import api from '../utils/api';
import toast from 'react-hot-toast';
const StockOut = () => {

  const parsePhotos = (photoStr) => {
    if (!photoStr) return [];
    if (photoStr.startsWith('[')) {
      try { return JSON.parse(photoStr); } catch (e) { return [photoStr]; }
    }
    return [photoStr];
  };
  const [stockEntries, setStockEntries] = useState([]);
  const [kitMode, setKitMode] = useState(false);
  const [kitBusy, setKitBusy] = useState(false);
  const [dispatchRevision, setDispatchRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const [viewingItem, setViewingItem] = useState(null);
  const [viewingPhoto, setViewingPhoto] = useState(null);

  const [photoSlideIndex, setPhotoSlideIndex] = useState(0);

  // Helper to extract cover photo if it's a JSON array (multiple photos)
  const getCoverPhoto = (photoData) => {
    if (!photoData) return null;
    try {
      const parsed = JSON.parse(photoData);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed[0];
    } catch (e) {
      return photoData; // Not JSON, assume raw string
    }
    return null;
  };

  const getAllPhotos = (photoData) => {
    if (!photoData) return [];
    try {
      const parsed = JSON.parse(photoData);
      if (Array.isArray(parsed)) return parsed;
    } catch (e) {
      return [photoData];
    }
    return [];
  };
  const [currentPage, setCurrentPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedHandover, setSelectedHandover] = useState('');

  const [staffList, setStaffList] = useState([]);
  const [itemsMaster, setItemsMaster] = useState({});
  const [currentStockMap, setCurrentStockMap] = useState({});

  const [totalRecords, setTotalRecords] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // New Filters
  const [filterType, setFilterType] = useState('fy'); // 'fy' or 'dateRange'
  const [selectedFY, setSelectedFY] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const getFinancialYears = () => {

    const parsePhotos = (photoStr) => {
      if (!photoStr) return [];
      if (photoStr.startsWith('[')) {
        try { return JSON.parse(photoStr); } catch (e) { return [photoStr]; }
      }
      return [photoStr];
    };
    const currentYear = new Date().getFullYear();
    const currentMonth = new Date().getMonth();
    const fyStartYear = currentMonth >= 3 ? currentYear : currentYear - 1;

    return [
      `${fyStartYear}-${(fyStartYear + 1).toString().slice(-2)}`,
      `${fyStartYear - 1}-${(fyStartYear).toString().slice(-2)}`,
      `${fyStartYear - 2}-${(fyStartYear - 1).toString().slice(-2)}`
    ];
  };

  const getDatesForFY = (fyString) => {
    if (!fyString) return null;
    const startYear = parseInt(fyString.split('-')[0], 10);
    return {
      start: `${startYear}-04-01`,
      end: `${startYear + 1}-03-31`
    };
  };

  const fetchMasters = async () => {
    try {
      const currentStockData = await api.currentStock.getAll();
      const itemMap = {};
      const stockMap = {};
      currentStockData.forEach(item => {
        itemMap[item.item_code] = { name: item.item_name, category: item.category, unit: item.unit };
        stockMap[item.item_code] = item.current_qty;
      });
      setItemsMaster(itemMap);
      setCurrentStockMap(stockMap);
    } catch (err) { console.error('Failed to fetch masters:', err); }
  };

  const buildQueryParams = () => {

    const parsePhotos = (photoStr) => {
      if (!photoStr) return [];
      if (photoStr.startsWith('[')) {
        try { return JSON.parse(photoStr); } catch (e) { return [photoStr]; }
      }
      return [photoStr];
    };
    let params = { page: currentPage, limit: 50, search: searchQuery, category: selectedCategory, handover_to: selectedHandover };
    if (filterType === 'fy' && selectedFY) {
      const fyDates = getDatesForFY(selectedFY);
      if (fyDates) { params.from_date = fyDates.start; params.to_date = fyDates.end; }
    } else if (filterType === 'dateRange') {
      if (fromDate) params.from_date = fromDate;
      if (toDate) params.to_date = toDate;
    }
    return params;
  };

  const fetchData = async () => {
    try {
      setLoading(true);
      const params = buildQueryParams();
      const response = await api.stockOut.getAllPaginated(params);
      const mappedEntries = (response.records || []).map(entry => ({
        id: entry.id,
        date: new Date(entry.date).toISOString().split('T')[0],
        time: entry.time,
        itemCode: entry.itemCode,
        itemName: entry.itemName,
        category: entry.category,
        quantity: entry.quantity,
        handoverTo: entry.handoverTo,
        unit: entry.item?.unit || itemsMaster[entry.itemCode]?.unit || 'Nos',
        photoUrl: entry.photoUrl,
        isSiteOut: Boolean(entry.isSiteOut)
      }));
      setStockEntries(mappedEntries);
      setTotalPages(response.pagination?.totalPages || 1);
      setTotalRecords(response.pagination?.total || 0);
    } catch (err) {
      console.error('Failed to fetch data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [currentPage, searchQuery, selectedCategory, selectedHandover, filterType, selectedFY, fromDate, toDate, dispatchRevision]);

  const refreshAfterKitDispatch = () => {
    setCurrentPage(1);
    setSearchQuery('');
    setSelectedCategory('');
    setSelectedHandover('');
    setSelectedFY('');
    setFromDate('');
    setToDate('');
    setDispatchRevision(value => value + 1);
    fetchMasters();
  };

  useEffect(() => {
    let active = true;
    fetchMasters();
    api.staff.getAssignable().then(staff => {
      if (active) setStaffList(staff);
    }).catch(error => console.error('Failed to fetch staff:', error));
    return () => { active = false; };
  }, []);

  // Form State
  const [newDate, setNewDate] = useState(new Date().toISOString().split('T')[0]);
  const [newTime, setNewTime] = useState(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }));
  const [newItemCode, setNewItemCode] = useState('');
  const [newItemName, setNewItemName] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [newQuantity, setNewQuantity] = useState('');
  const [newHandoverTo, setNewHandoverTo] = useState('');
  const [newSubUnit, setNewSubUnit] = useState('Nos');
  const [editingId, setEditingId] = useState(null);

  // Custom Dropdown State
  const [showItemDropdown, setShowItemDropdown] = useState(false);
  const [itemSearchTerm, setItemSearchTerm] = useState('');

  // Auto-fill logic when Item Code changes
  const handleItemCodeChange = (e) => {
    const code = e.target.value.toUpperCase();
    setNewItemCode(code);

    // Auto-populate item name and category if code exists in master data
    if (itemsMaster[code]) {
      setNewItemName(itemsMaster[code].name);
      setNewCategory(itemsMaster[code].category);
      setNewSubUnit(itemsMaster[code].unit || 'Nos');
    } else {
      setNewItemName('');
      setNewCategory('');
      setNewSubUnit('Nos');
    }
  };

  const handleSaveDispatch = async () => {
    if (!newDate || !newItemCode || !newItemName || !newCategory || !newQuantity || !newHandoverTo) {
      alert(t('Please fill all mandatory fields.'));
      return;
    }

    try {
      let finalQty = parseFloat(newQuantity);
      if (newSubUnit === 'ml' || newSubUnit === 'gms') {
        finalQty = finalQty / 1000;
      }

      const availableQty = currentStockMap[newItemCode] || 0;
      if (finalQty > availableQty) {
        alert(t(`Cannot dispatch more than current stock! Available: ${availableQty} ${itemsMaster[newItemCode]?.unit || ''}`));
        return;
      }

      if (editingId) {
        await api.stockOut.update(editingId, {
          date: newDate,
          time: newTime,
          item_code: newItemCode,
          item_name: newItemName,
          category: newCategory,
          quantity: finalQty,
          handover_to: newHandoverTo || 'Unknown'
        });
      } else {
        await api.stockOut.create({
          date: newDate,
          time: newTime,
          item_code: newItemCode,
          item_name: newItemName,
          category: newCategory,
          quantity: finalQty,
          handover_to: newHandoverTo || 'Unknown'
        });
        setCurrentPage(1);
      }

      await fetchData();
      await fetchMasters();

      // Reset form fields
      setEditingId(null);
      setNewTime(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }));
      setNewItemCode('');
      setNewItemName('');
      setNewCategory('');
      setNewQuantity('');
      setNewHandoverTo('');
      setIsModalOpen(false);
      toast.success('Successfully Stocked Out!');
    } catch (err) {
      toast.error('Save failed: ' + err.message);
    }
  };

  const handleEditDispatch = (entry) => {
    setEditingId(entry.id);
    setNewDate(entry.date);
    setNewTime(entry.time || new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }));
    setNewItemCode(entry.itemCode);
    setNewItemName(entry.itemName);
    setNewCategory(entry.category);
    setNewQuantity(entry.quantity.toString());
    setNewHandoverTo(entry.handoverTo);
    setIsModalOpen(true);
  };

  const handleDeleteDispatch = async (id) => {
    if (window.confirm("Are you sure you want to delete this dispatch entry?")) {
      try {
        await api.stockOut.delete(id);
        await fetchData();
        await fetchMasters();
      } catch (err) {
        alert('Delete failed: ' + err.message);
      }
    }
  };

  const handleOpenModal = () => {

    const parsePhotos = (photoStr) => {
      if (!photoStr) return [];
      if (photoStr.startsWith('[')) {
        try { return JSON.parse(photoStr); } catch (e) { return [photoStr]; }
      }
      return [photoStr];
    };
    setEditingId(null);
    setNewDate(new Date().toISOString().split('T')[0]);
    setNewTime(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }));
    setNewItemCode('');
    setNewItemName('');
    setNewCategory('');
    setNewQuantity('');
    setNewHandoverTo('');
    setIsModalOpen(true);
  };

  const formRef = React.useRef(null);

  useEffect(() => {
    if (location.state?.openAddModal) {
      handleOpenModal();
      if (formRef.current) {
        formRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location]);

  const handleReturn = async (id) => {
    const entry = stockEntries.find(e => e.id === id);
    if (!entry) return;

    const returnStr = window.prompt(`How many ${entry.itemName} are being returned? (Currently out: ${entry.quantity})`);
    if (!returnStr) return;

    const returnQty = parseFloat(returnStr);
    if (isNaN(returnQty) || returnQty <= 0) {
      alert("Please enter a valid positive number.");
      return;
    }

    if (returnQty > entry.quantity) {
      alert("Cannot return more than the currently dispatched quantity.");
      return;
    }

    try {
      const now = new Date();
      await api.stockIn.create({
        date: now.toISOString().split('T')[0],
        time: now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
        item_code: entry.itemCode,
        item_name: entry.itemName,
        category: entry.category,
        quantity: returnQty,
        source: 'Return',
        remarks: `Returned by ${entry.handoverTo || 'Unknown'}`
      });

      toast.success(`Successfully recorded return of ${returnQty} ${entry.unit || 'units'}`);
      await fetchData(); // Refresh the list from the server
      await fetchMasters();
    } catch (err) {
      toast.error('Failed to process return: ' + err.message);
    }
  };

  const fetchAllFilteredData = async () => {
    const params = buildQueryParams();
    delete params.page;
    delete params.limit;
    const entries = await api.stockOut.getAll(params);
    return entries.map(entry => ({
      ...entry,
      date: new Date(entry.date).toISOString().split('T')[0],
      unit: itemsMaster[entry.itemCode]?.unit || 'Nos'
    }));
  };

  const handleExportPDF = async () => {
    const data = await fetchAllFilteredData();
    const tableColumn = ["DATE & TIME", "ITEM CODE", "ITEM NAME", "CATEGORY", "HANDOVER TO", "QUANTITY DISPATCHED", "CURRENT STOCK"];
    const tableRows = [];
    data.forEach(item => {
      tableRows.push([`${item.date} ${formatTime12h(item.time)}`.trimEnd(), item.itemCode, item.itemName, item.category,
        item.handoverTo, item.quantity, currentStockMap[item.itemCode] ?? 0]);
    });
    await exportToPDF("Stock Out Report", tableColumn, tableRows, "stock_out.pdf");
  };

  const handleExportExcel = async () => {
    const data = await fetchAllFilteredData();
    const excelData = data.map(item => ({
      "DATE & TIME": `${item.date} ${item.time || ''}`,
      "ITEM CODE": item.itemCode,
      "ITEM NAME": item.itemName,
      "CATEGORY": item.category,
      "HANDOVER TO": item.handoverTo,
      "QUANTITY DISPATCHED": item.quantity,
      "CURRENT STOCK": currentStockMap[item.itemCode] ?? 0
    }));
    exportToExcel(excelData, "StockOut", "stock_out.xlsx");
  };

  const handoverOptions = staffList.map(person => (
    <option key={person.id} value={person.name} style={{ backgroundColor: 'var(--surface-bg)', color: 'var(--text-primary)' }}>{person.name}</option>
  ));
  const savedHandoverIsMissing = newHandoverTo && !staffList.some(person => person.name === newHandoverTo);

  return (
    <div className="store-page" style={{ padding: '2rem', fontFamily: 'var(--font-sans)', backgroundColor: 'var(--surface-bg)', minHeight: '100%' }}>

      {/* Header Section */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 'bold', color: 'var(--slate-900)', margin: 0 }}>{t('Stock Out (Dispatch)')}</h1>
          <p style={{ color: 'var(--slate-500)', marginTop: '0.25rem' }}>{t('Record outgoing inventory and dispatches')}</p>
        </div>
      </div>

      <div className="site-out-tabs stock-out-tabs" role="group" aria-label={t('Record Dispatch')} ref={formRef}>
        <button type="button" className={kitMode ? 'site-out-tab' : 'site-out-tab active'}
          aria-pressed={!kitMode} disabled={kitBusy} onClick={() => setKitMode(false)}>{t('Item Out')}</button>
        <button type="button" className={kitMode ? 'site-out-tab active' : 'site-out-tab'}
          aria-pressed={kitMode} onClick={() => setKitMode(true)}>{t('Kit Out')}</button>
      </div>
      {kitMode ? (
        <KitOutForm staff={staffList} stock={currentStockMap} onDispatched={refreshAfterKitDispatch}
          busy={kitBusy} setBusy={setKitBusy} />
      ) : (
      <div className="entry-panel" style={{
        backgroundColor: 'var(--surface-bg)',
        borderRadius: '12px',
        padding: '1.5rem',
        marginBottom: '2rem',
        border: '1px solid var(--border-color)',
        boxShadow: '0 2px 4px rgba(0,0,0,0.02)'
      }}>
        <h2 style={{ fontSize: '1.1rem', fontWeight: 'bold', color: 'var(--slate-900)', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Plus size={20} color='#3b82f6' />
          {t('Record Dispatch')}
        </h2>

        <div className="entry-fields" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.25rem', marginBottom: '1.5rem' }}>
          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-secondary)', fontWeight: '600', fontSize: '0.875rem' }}>{t('Date')}<RequiredMark /></label>
            <div style={{ display: 'flex', alignItems: 'center', backgroundColor: 'var(--surface-bg)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '0 0.5rem' }}>
              <input
                type="date"
                max={new Date().toISOString().split('T')[0]}
                value={newDate}
                onChange={(e) => {
                  const today = new Date().toISOString().split('T')[0];
                  setNewDate(e.target.value > today ? today : e.target.value);
                }}
                style={{ border: 'none', outline: 'none', padding: '0.75rem', width: '100%', fontSize: '0.95rem', backgroundColor: 'transparent', color: 'var(--text-primary)', fontWeight: '600' }}
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-secondary)', fontWeight: '600', fontSize: '0.875rem' }}>{t('Time')}<RequiredMark /></label>
            <div style={{ display: 'flex', alignItems: 'center', backgroundColor: 'var(--surface-bg)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '0 0.5rem' }}>
              <input
                type="time"
                value={newTime}
                onChange={(e) => {
                  const today = new Date().toISOString().split('T')[0];
                  const now = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
                  if (newDate === today && e.target.value > now) {
                    setNewTime(now);
                  } else {
                    setNewTime(e.target.value);
                  }
                }}
                style={{ border: 'none', outline: 'none', padding: '0.75rem', width: '100%', fontSize: '0.95rem', backgroundColor: 'transparent', color: 'var(--text-primary)', fontWeight: '600' }}
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-secondary)', fontWeight: '600', fontSize: '0.875rem' }}>{t('Item Code')}<RequiredMark /></label>
            <div
              style={{ position: 'relative' }}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) {
                  setShowItemDropdown(false);
                }
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', backgroundColor: 'var(--surface-bg)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '0 0.5rem' }}>
                <Hash size={18} color='var(--text-secondary)' />
                <input
                  type="text"
                  placeholder="Search item code..."
                  value={newItemCode}
                  onChange={handleItemCodeChange}
                  onFocus={() => setShowItemDropdown(true)}
                  style={{ border: 'none', outline: 'none', padding: '0.75rem', width: '100%', fontSize: '0.95rem', backgroundColor: 'transparent', color: 'var(--text-primary)' }}
                />
              </div>

              {showItemDropdown && (
                <div className="item-options" style={{ position: 'absolute', top: '100%', left: 0, width: '350px', backgroundColor: 'var(--surface-bg)', border: '1px solid var(--border-color)', borderRadius: '8px', boxShadow: '0 10px 25px -5px rgba(0,0,0,0.1)', zIndex: 50, marginTop: '4px', overflow: 'hidden' }}>
                  <div style={{ padding: '0.75rem', borderBottom: '1px solid var(--border-color)' }}>
                    <input
                      type="text"
                      placeholder="Item name or code..."
                      value={itemSearchTerm}
                      onChange={(e) => setItemSearchTerm(e.target.value)}
                      autoFocus
                      style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', outline: 'none' }}
                    />
                  </div>
                  <div style={{ maxHeight: '250px', overflowY: 'auto' }}>
                    {Object.keys(itemsMaster)
                      .filter(code => {
                        const search = (itemSearchTerm || (showItemDropdown ? newItemCode : '')).toLowerCase();
                        return itemsMaster[code].name.toLowerCase().includes(search) || code.toLowerCase().includes(search);
                      })
                      .map(code => (
                        <div
                          key={code}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setNewItemCode(code);
                            setNewItemName(itemsMaster[code].name);
                            setNewCategory(itemsMaster[code].category);
                            setNewSubUnit(itemsMaster[code].unit || 'Nos');
                            setShowItemDropdown(false);
                            setItemSearchTerm('');
                          }}
                          style={{ padding: '0.75rem 1rem', cursor: 'pointer', borderBottom: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column' }}
                          onMouseOver={(e) => e.currentTarget.style.backgroundColor = 'var(--table-hover)'}
                          onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                        >
                          <span style={{ fontWeight: 'bold', color: 'var(--text-primary)' }}>{code}</span>
                          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{itemsMaster[code].name}</span>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-secondary)', fontWeight: '600', fontSize: '0.875rem' }}>{t('Item Name (Auto)')}</label>
            <div style={{ display: 'flex', alignItems: 'center', backgroundColor: 'var(--slate-100)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '0 0.5rem' }}>
              <Tag size={18} color='var(--slate-400)' />
              <input type="text" placeholder="Auto" value={newItemName} readOnly style={{ border: 'none', outline: 'none', padding: '0.75rem', width: '100%', fontSize: '0.95rem', backgroundColor: 'transparent', color: 'var(--slate-600)', fontWeight: '600' }} />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-secondary)', fontWeight: '600', fontSize: '0.875rem' }}>{t('Current Stock')}</label>
            <div style={{ display: 'flex', alignItems: 'center', backgroundColor: 'var(--slate-100)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '0 0.5rem' }}>
              <Layers size={18} color='var(--slate-400)' />
              <input type="text" placeholder="Auto" value={newItemCode ? `${currentStockMap[newItemCode] || 0} ${itemsMaster[newItemCode]?.unit || ''}` : ''} readOnly style={{ border: 'none', outline: 'none', padding: '0.75rem', width: '100%', fontSize: '0.95rem', backgroundColor: 'transparent', color: 'var(--slate-600)', fontWeight: '600' }} />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-secondary)', fontWeight: '600', fontSize: '0.875rem' }}>{t('Handover To')}<RequiredMark /></label>
            <div style={{ display: 'flex', alignItems: 'center', backgroundColor: 'var(--surface-bg)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '0 0.5rem' }}>
              <Users size={18} color='var(--text-secondary)' />
              <SearchableSelect aria-label={t("Handover To")} className="stock-person-select" value={newHandoverTo} onValueChange={nextValue => setNewHandoverTo(nextValue)} style={{ border: 'none', outline: 'none', padding: '0.75rem', width: '100%', fontSize: '0.95rem', backgroundColor: 'transparent', color: 'var(--text-primary)' }}>
                <option value="" style={{ backgroundColor: 'var(--surface-bg)', color: 'var(--text-primary)' }}>-- Select --</option>
                {savedHandoverIsMissing && <option value={newHandoverTo}>{newHandoverTo}</option>}
                {handoverOptions}
              </SearchableSelect>
            </div>
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-secondary)', fontWeight: '600', fontSize: '0.875rem' }}>{t('Quantity Dispatched')}<RequiredMark /></label>
            <div style={{ display: 'flex', alignItems: 'center', backgroundColor: 'var(--surface-bg)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '0 0.5rem' }}>
              <Layers size={18} color='var(--text-secondary)' />
              <input type="number" step={['nos', 'ml', 'gms'].includes((newSubUnit || '').toLowerCase()) ? "1" : "0.01"} min={['nos', 'ml', 'gms'].includes((newSubUnit || '').toLowerCase()) ? "1" : "0.01"} placeholder="Qty" value={newQuantity} onChange={(e) => {
                const val = e.target.value;
                if (val === '' || Number(val) > 0) setNewQuantity(val);
              }} style={{ border: 'none', outline: 'none', padding: '0.75rem', width: '100%', fontSize: '0.95rem', backgroundColor: 'transparent', color: 'var(--text-primary)' }} />

              {newItemCode && itemsMaster[newItemCode] && (
                <select
                  value={newSubUnit}
                  onChange={(e) => setNewSubUnit(e.target.value)}
                  style={{ border: 'none', outline: 'none', padding: '0.5rem', backgroundColor: 'transparent', color: 'var(--text-secondary)', fontWeight: 'bold', borderLeft: '1px solid var(--border-color)', cursor: 'pointer' }}
                >
                  <option value={itemsMaster[newItemCode].unit} style={{ backgroundColor: 'var(--surface-bg)', color: 'var(--text-primary)' }}>{itemsMaster[newItemCode].unit}</option>
                  {(itemsMaster[newItemCode].unit?.toLowerCase() === 'ltr' || itemsMaster[newItemCode].unit?.toLowerCase() === 'ltrs') && <option value="ml" style={{ backgroundColor: 'var(--surface-bg)', color: 'var(--text-primary)' }}>ml</option>}
                  {(itemsMaster[newItemCode].unit?.toLowerCase() === 'kg' || itemsMaster[newItemCode].unit?.toLowerCase() === 'kgs') && <option value="gms" style={{ backgroundColor: 'var(--surface-bg)', color: 'var(--text-primary)' }}>gms</option>}
                </select>
              )}
            </div>
          </div>

          <div className="form-actions" style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '1rem', marginTop: '1rem' }}>
            <button
              onClick={() => {
                setNewTime(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }));
                setNewItemCode('');
                setNewItemName('');
                setNewCategory('');
                setNewQuantity('');
                setNewHandoverTo('');
              }}
              style={{
                padding: '0.6rem 1.5rem', borderRadius: '8px', border: '1px solid var(--border-color)', backgroundColor: 'transparent',
                color: 'var(--text-primary)', fontWeight: '600', cursor: 'pointer'
              }}
            >
              {t('Cancel')}
            </button>
            <button
              onClick={handleSaveDispatch}
              style={{
                padding: '0.6rem 1.5rem', borderRadius: '8px', border: 'none', backgroundColor: 'var(--primary-button)',
                color: '#ffffff', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem'
              }}
            >
              <Send size={18} />
              {t('Add Dispatch')}
            </button>
          </div>
        </div>
      </div>

      )}
      {/* Modal Form Section (Edit Only) */}
      {isModalOpen && editingId && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1000,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          backdropFilter: 'blur(4px)'
        }}>
          <div className="dialog-panel" style={{
            backgroundColor: 'var(--surface-bg)',
            borderRadius: '16px',
            padding: '2rem',
            width: '90%',
            maxWidth: '900px',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
            border: '1px solid var(--border-color)',
            position: 'relative'
          }}>
            <button onClick={() => setIsModalOpen(false)} style={{ position: 'absolute', top: '1rem', right: '1rem', background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--slate-400)' }}>
              <Plus size={24} style={{ transform: 'rotate(45deg)' }} />
            </button>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 'bold', color: 'var(--slate-900)', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Plus size={22} color='#3b82f6' />
              {t('Edit Stock Out')}
            </h2>

            <div className="entry-fields" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.25rem', marginBottom: '1.5rem' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-secondary)', fontWeight: '600', fontSize: '0.875rem' }}>{t('Date')}<RequiredMark /></label>
                <div style={{ display: 'flex', alignItems: 'center', backgroundColor: 'var(--slate-100)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '0 0.5rem' }}>
                  <input
                    type="date"
                    max={new Date().toISOString().split('T')[0]}
                    value={newDate}
                    onChange={(e) => {
                      const today = new Date().toISOString().split('T')[0];
                      setNewDate(e.target.value > today ? today : e.target.value);
                    }}
                    style={{ border: 'none', outline: 'none', padding: '0.75rem', width: '100%', fontSize: '0.95rem', backgroundColor: 'transparent', color: 'var(--text-primary)', fontWeight: '600' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-secondary)', fontWeight: '600', fontSize: '0.875rem' }}>{t('Time')}</label>
                <div style={{ display: 'flex', alignItems: 'center', backgroundColor: 'var(--surface-bg)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '0 0.5rem' }}>
                  <input
                    type="time"
                    value={newTime}
                    onChange={(e) => {
                      const today = new Date().toISOString().split('T')[0];
                      const now = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
                      if (newDate === today && e.target.value > now) {
                        setNewTime(now);
                      } else {
                        setNewTime(e.target.value);
                      }
                    }}
                    style={{ border: 'none', outline: 'none', padding: '0.75rem', width: '100%', fontSize: '0.95rem', backgroundColor: 'transparent', color: 'var(--text-primary)', fontWeight: '600' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-secondary)', fontWeight: '600', fontSize: '0.875rem' }}>{t('Item Code')}<RequiredMark /></label>
                <div style={{ display: 'flex', alignItems: 'center', backgroundColor: 'var(--surface-bg)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '0 0.5rem' }}>
                  <Hash size={18} color='var(--text-secondary)' />
                  <input type="text" list="stockout-item-codes" placeholder="e.g. E-001" value={newItemCode} onChange={handleItemCodeChange} style={{ border: 'none', outline: 'none', padding: '0.75rem', width: '100%', fontSize: '0.95rem', backgroundColor: 'transparent', color: 'var(--text-primary)' }} />
                  <datalist id="stockout-item-codes">
                    {Object.keys(itemsMaster).map(code => (
                      <option key={code} value={code}>{itemsMaster[code].name}</option>
                    ))}
                  </datalist>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-secondary)', fontWeight: '600', fontSize: '0.875rem' }}>{t('Item Name (Auto)')}</label>
                <div style={{ display: 'flex', alignItems: 'center', backgroundColor: 'var(--slate-100)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '0 0.5rem' }}>
                  <Tag size={18} color='var(--slate-400)' />
                  <input type="text" placeholder="Auto" value={newItemName} readOnly style={{ border: 'none', outline: 'none', padding: '0.75rem', width: '100%', fontSize: '0.95rem', backgroundColor: 'transparent', color: 'var(--slate-600)', fontWeight: '600' }} />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-secondary)', fontWeight: '600', fontSize: '0.875rem' }}>{t('Current Stock')}</label>
                <div style={{ display: 'flex', alignItems: 'center', backgroundColor: 'var(--slate-100)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '0 0.5rem' }}>
                  <Layers size={18} color='var(--slate-400)' />
                  <input type="text" placeholder="Auto" value={newItemCode ? `${currentStockMap[newItemCode] || 0} ${itemsMaster[newItemCode]?.unit || ''}` : ''} readOnly style={{ border: 'none', outline: 'none', padding: '0.75rem', width: '100%', fontSize: '0.95rem', backgroundColor: 'transparent', color: 'var(--slate-600)', fontWeight: '600' }} />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-secondary)', fontWeight: '600', fontSize: '0.875rem' }}>{t('Handover To')}<RequiredMark /></label>
                <div style={{ display: 'flex', alignItems: 'center', backgroundColor: 'var(--surface-bg)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '0 0.5rem' }}>
                  <Users size={18} color='var(--text-secondary)' />
                  <SearchableSelect aria-label={t("Handover To")} className="stock-person-select" value={newHandoverTo} onValueChange={nextValue => setNewHandoverTo(nextValue)} style={{ border: 'none', outline: 'none', padding: '0.75rem', width: '100%', fontSize: '0.95rem', backgroundColor: 'transparent', color: 'var(--text-primary)' }}>
                    <option value="">-- Select --</option>
                    {savedHandoverIsMissing && <option value={newHandoverTo}>{newHandoverTo}</option>}
                    {handoverOptions}
                  </SearchableSelect>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-secondary)', fontWeight: '600', fontSize: '0.875rem' }}>{t('Quantity Dispatched')}<RequiredMark /></label>
                <div style={{ display: 'flex', alignItems: 'center', backgroundColor: 'var(--surface-bg)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '0 0.5rem' }}>
                  <Layers size={18} color='var(--text-secondary)' />
                  <input type="number" step={['nos', 'ml', 'gms', 'pcs', 'box', 'set', 'pairs'].includes((newSubUnit || '').toLowerCase()) ? "1" : "0.01"} min={['nos', 'ml', 'gms', 'pcs', 'box', 'set', 'pairs'].includes((newSubUnit || '').toLowerCase()) ? "1" : "0.01"} placeholder="Qty" value={newQuantity} onChange={(e) => {
                    const val = e.target.value;
                    if (val === '' || Number(val) > 0) setNewQuantity(val);
                  }} style={{ border: 'none', outline: 'none', padding: '0.75rem', width: '100%', fontSize: '0.95rem', backgroundColor: 'transparent', color: 'var(--text-primary)' }} />

                  {newItemCode && itemsMaster[newItemCode] && (
                    <select
                      value={newSubUnit}
                      onChange={(e) => setNewSubUnit(e.target.value)}
                      style={{ border: 'none', outline: 'none', padding: '0.5rem', backgroundColor: 'transparent', color: 'var(--text-secondary)', fontWeight: 'bold', borderLeft: '1px solid var(--border-color)', cursor: 'pointer' }}
                    >
                      <option value={itemsMaster[newItemCode].unit}>{itemsMaster[newItemCode].unit}</option>
                      {itemsMaster[newItemCode].unit === 'Ltr' && <option value="ml">ml</option>}
                      {itemsMaster[newItemCode].unit === 'Kgs' && <option value="gms">gms</option>}
                    </select>
                  )}
                </div>
              </div>

              <div className="form-actions" style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '1rem', marginTop: '1rem' }}>
                <button
                  onClick={() => {
                    setIsModalOpen(false);
                    setEditingId(null);
                  }}
                  style={{
                    padding: '0.6rem 1.5rem', borderRadius: '8px', border: '1px solid var(--border-color)', backgroundColor: 'transparent',
                    color: 'var(--text-primary)', fontWeight: '600', cursor: 'pointer'
                  }}
                >
                  {t('Cancel')}
                </button>
                <button
                  onClick={handleSaveDispatch}
                  style={{
                    padding: '0.6rem 1.5rem', borderRadius: '8px', border: 'none', backgroundColor: 'var(--primary-button)',
                    color: '#ffffff', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem'
                  }}
                >
                  <Send size={18} />
                  {t('Save Changes')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Export Buttons */}
      <div className="export-actions" style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginBottom: '1rem' }}>
        <button onClick={handleExportPDF} style={{ backgroundColor: 'transparent', color: 'var(--danger-text)', border: '1.5px solid currentColor', padding: '0.4rem 1.25rem', borderRadius: '8px', fontWeight: '500', display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontFamily: 'var(--font-sans)', letterSpacing: '0.5px' }}>
          <Download size={18} /> PDF
        </button>
        <button onClick={handleExportExcel} style={{ backgroundColor: 'transparent', color: 'var(--success-text)', border: '1.5px solid currentColor', padding: '0.4rem 1.25rem', borderRadius: '8px', fontWeight: '500', display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontFamily: 'var(--font-sans)', letterSpacing: '0.5px' }}>
          <FileSpreadsheet size={18} /> Excel
        </button>
      </div>

      {/* Filters Section */}
      <div className="record-filters" style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap', marginBottom: '2rem' }}>
        <div style={{ position: 'relative', flex: '1', minWidth: '250px' }}>
          <Search size={18} color='var(--slate-400)' style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
          <input
            type="text"
            placeholder="Item name or code..."
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
            style={{
              padding: '0.65rem 1rem 0.65rem 2.5rem',
              borderRadius: '8px',
              border: '1px solid var(--border-color)',
              outline: 'none',
              width: '100%',
              backgroundColor: 'var(--surface-bg)',
              color: 'var(--text-primary)'
            }}
          />
        </div>

        <select
          value={selectedCategory}
          onChange={(e) => { setSelectedCategory(e.target.value); setCurrentPage(1); }}
          style={{ padding: '0.65rem 1rem', borderRadius: '8px', border: '1px solid var(--border-color)', outline: 'none', backgroundColor: 'var(--surface-bg)', color: 'var(--text-primary)', minWidth: '150px', cursor: 'pointer' }}
        >
          <option value="" style={{ backgroundColor: 'var(--surface-bg)', color: 'var(--text-primary)' }}>All Categories</option>
          {[...new Set(stockEntries.map(e => e.category))].filter(Boolean).sort().map((cat, idx) => (
            <option key={idx} value={cat} style={{ backgroundColor: 'var(--surface-bg)', color: 'var(--text-primary)' }}>{cat}</option>
          ))}
        </select>

        <SearchableSelect aria-label={t("Filter by handover to")}
          value={selectedHandover}
          onValueChange={nextValue => { setSelectedHandover(nextValue); setCurrentPage(1); }}
          style={{ padding: '0.65rem 1rem', borderRadius: '8px', border: '1px solid var(--border-color)', outline: 'none', backgroundColor: 'var(--surface-bg)', color: 'var(--text-primary)', minWidth: '150px', cursor: 'pointer' }}
        >
          <option value="" style={{ backgroundColor: 'var(--surface-bg)', color: 'var(--text-primary)' }}>All Staff/Helpers</option>
          {[...new Set([
            selectedHandover,
            ...stockEntries.map(e => e.handoverTo),
            ...staffList.map(person => person.name)
          ])].filter(Boolean).sort().map(person => (
            <option key={person} value={person} style={{ backgroundColor: 'var(--surface-bg)', color: 'var(--text-primary)' }}>{person}</option>
          ))}
        </SearchableSelect>
      </div>

      <div className="period-filters" style={{ display: 'flex', gap: '2rem', alignItems: 'flex-start', flexWrap: 'wrap', marginBottom: '2rem', padding: '1rem', backgroundColor: 'var(--surface-bg)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>

        {/* Filter Type Options */}
        <div>
          <label style={{ display: 'block', marginBottom: '0.75rem', fontWeight: 'bold', color: 'var(--slate-600)', fontSize: '0.85rem' }}>Filter Type</label>
          <div className="period-options" style={{ display: 'flex', gap: '1.5rem', alignItems: 'center', height: '42px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', color: 'var(--slate-700)', fontSize: '0.95rem' }}>
              <input
                type="radio"
                name="filterType"
                value="fy"
                checked={filterType === 'fy'}
                onChange={(e) => { setFilterType(e.target.value); setCurrentPage(1); }}
                style={{ width: '18px', height: '18px', cursor: 'pointer' }}
              />
              Financial Year
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', color: 'var(--slate-700)', fontSize: '0.95rem' }}>
              <input
                type="radio"
                name="filterType"
                value="dateRange"
                checked={filterType === 'dateRange'}
                onChange={(e) => { setFilterType(e.target.value); setCurrentPage(1); }}
                style={{ width: '18px', height: '18px', cursor: 'pointer' }}
              />
              Date Range
            </label>
          </div>
        </div>

        {/* Dynamic Inputs Based on Filter Type */}
        {filterType === 'fy' ? (
          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 'bold', color: 'var(--slate-600)', fontSize: '0.85rem' }}>Financial Year</label>
            <select
              value={selectedFY}
              onChange={(e) => { setSelectedFY(e.target.value); setCurrentPage(1); }}
              style={{ padding: '0.65rem 1rem', borderRadius: '8px', border: '1px solid var(--border-color)', outline: 'none', backgroundColor: 'var(--surface-bg)', color: 'var(--text-primary)', minWidth: '200px', cursor: 'pointer', height: '42px' }}
            >
              <option value="" style={{ backgroundColor: 'var(--surface-bg)', color: 'var(--text-primary)' }}>-- Select FY --</option>
              {getFinancialYears().map((fy, idx) => (
                <option key={idx} value={fy} style={{ backgroundColor: 'var(--surface-bg)', color: 'var(--text-primary)' }}>{idx === 0 ? 'Current FY ' : idx === 1 ? 'Last FY ' : 'Previous FY '}({fy})</option>
              ))}
            </select>
          </div>
        ) : (
          <div className="period-range" style={{ display: 'flex', gap: '1rem' }}>
            <div>
              <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 'bold', color: 'var(--slate-600)', fontSize: '0.85rem' }}>From Date</label>
              <input
                type="date"
                max={toDate || new Date().toISOString().split('T')[0]}
                value={fromDate}
                onChange={(e) => { setFromDate(e.target.value); setCurrentPage(1); }}
                style={{ padding: '0.65rem 1rem', borderRadius: '8px', border: '1px solid var(--border-color)', outline: 'none', backgroundColor: 'var(--surface-bg)', color: 'var(--text-primary)', height: '42px' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 'bold', color: 'var(--slate-600)', fontSize: '0.85rem' }}>To Date</label>
              <input
                type="date"
                min={fromDate}
                max={new Date().toISOString().split('T')[0]}
                value={toDate}
                onChange={(e) => { setToDate(e.target.value); setCurrentPage(1); }}
                style={{ padding: '0.65rem 1rem', borderRadius: '8px', border: '1px solid var(--border-color)', outline: 'none', backgroundColor: 'var(--surface-bg)', color: 'var(--text-primary)', height: '42px' }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Table Section */}
      <div style={{ backgroundColor: 'var(--surface-bg)', border: 'none' }}>
        {(() => {
          const currentRecords = stockEntries;
          return (
            <>
              <div className="stock-out-table-scroll">
              <table className="record-table" style={{ width: '100%', minWidth: '1120px', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr style={{ backgroundColor: 'var(--slate-50)', borderBottom: '2px solid var(--divider)' }}>
                    <th style={{ color: 'var(--slate-600)', padding: '1rem', fontWeight: 'bold', fontSize: '0.85rem', letterSpacing: '0.5px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>{t('DATE')}</div>
                    </th>
                    <th style={{ color: 'var(--slate-600)', padding: '1rem', fontWeight: 'bold', fontSize: '0.85rem', letterSpacing: '0.5px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>{t('TIME')}</div>
                    </th>
                    <th style={{ color: 'var(--slate-600)', padding: '1rem', fontWeight: 'bold', fontSize: '0.85rem', letterSpacing: '0.5px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>{t('ITEM CODE')}</div>
                    </th>
                    <th style={{ color: 'var(--slate-600)', padding: '1rem', fontWeight: 'bold', fontSize: '0.85rem', letterSpacing: '0.5px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>{t('ITEM NAME (AUTO)')}</div>
                    </th>
                    <th style={{ color: 'var(--slate-600)', padding: '1rem', fontWeight: 'bold', fontSize: '0.85rem', letterSpacing: '0.5px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>{t('CATEGORY (AUTO)')}</div>
                    </th>
                    <th style={{ color: 'var(--slate-600)', padding: '1rem', fontWeight: 'bold', fontSize: '0.85rem', letterSpacing: '0.5px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>{t('UNIT')}</div>
                    </th>
                    <th style={{ color: 'var(--slate-600)', padding: '1rem', fontWeight: 'bold', fontSize: '0.85rem', letterSpacing: '0.5px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>{t('HANDOVER TO')}</div>
                    </th>
                    <th style={{ color: 'var(--slate-600)', padding: '1rem', fontWeight: 'bold', fontSize: '0.85rem', letterSpacing: '0.5px', textAlign: 'right' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', justifyContent: 'flex-end' }}>{t('QUANTITY DISPATCHED')}</div>
                    </th>
                    <th title={t('Available stock after all recorded movements')} style={{ color: 'var(--slate-600)', padding: '1rem', fontWeight: 'bold', fontSize: '0.85rem', letterSpacing: '0.5px', textAlign: 'right' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', justifyContent: 'flex-end' }}>{t('CURRENT STOCK')}</div>
                    </th>
                    <th style={{ color: 'var(--slate-600)', padding: '1rem', fontWeight: 'bold', fontSize: '0.85rem', letterSpacing: '0.5px', textAlign: 'center' }}>
                      {t('ACTION')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {currentRecords.map((entry) => (
                    <tr key={entry.id} style={{ borderBottom: '1px solid var(--divider)' }}>
                      <td data-label={t('DATE')} style={{ padding: '1.25rem 1rem', color: 'var(--slate-500)', fontSize: '0.95rem' }}>{entry.date}</td>
                      <td data-label={t('TIME')} style={{ padding: '1.25rem 1rem', color: 'var(--slate-500)', fontSize: '0.95rem' }}>{formatTime12h(entry.time) || 'N/A'}</td>
                      <td data-label={t('ITEM CODE')} style={{ padding: '1.25rem 1rem', color: 'var(--slate-900)', fontWeight: 'bold', fontSize: '0.95rem' }}>{entry.itemCode}</td>
                      <td data-label={t('ITEM NAME')} style={{ padding: '1.25rem 1rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                          <ItemThumbnail compact src={getCoverPhoto(entry.photoUrl)} itemName={entry.itemName} onPreview={() => setViewingPhoto(entry)} />
                          <span style={{ color: 'var(--slate-700)', fontWeight: '600', fontSize: '0.95rem' }}>{entry.itemName}</span>
                        </div>
                      </td>
                      <td data-label={t('CATEGORY')} style={{ padding: '1.25rem 1rem' }}>
                        <span style={{ backgroundColor: 'var(--slate-100)', color: 'var(--slate-600)', padding: '0.35rem 0.75rem', borderRadius: '20px', fontWeight: 'bold', fontSize: '0.85rem' }}>
                          {entry.category}
                        </span>
                      </td>
                      <td data-label={t('UNIT')} style={{ padding: '1.25rem 1rem', color: 'var(--slate-500)', fontSize: '0.9rem' }}>
                        {entry.unit}
                      </td>
                      <td data-label={t('HANDOVER TO')} style={{ padding: '1.25rem 1rem', color: 'var(--slate-600)', fontSize: '0.9rem', fontWeight: 'bold' }}>
                        {entry.handoverTo}
                      </td>
                      <td data-label={t('QUANTITY DISPATCHED')} style={{ padding: '1.25rem 1rem', textAlign: 'right' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.25rem' }}>
                          <span style={{
                            backgroundColor: 'var(--danger-bg)', color: 'var(--danger-text)',
                            padding: '0.35rem 0.75rem', borderRadius: '20px',
                            fontWeight: 'bold', fontSize: '0.9rem', whiteSpace: 'nowrap'
                          }}>
                            - {(entry.unit === 'Ltr' && entry.quantity < 1)
                              ? `${entry.quantity * 1000} ml`
                              : (entry.unit === 'Kgs' && entry.quantity < 1)
                                ? `${entry.quantity * 1000} gms`
                                : `${entry.quantity} ${entry.unit}`}
                          </span>
                          {entry.returned > 0 && (
                            <span style={{ color: 'var(--success-text)', fontSize: '0.75rem', fontWeight: 'bold' }}>
                              (+ {entry.returned} Returned)
                            </span>
                          )}
                        </div>
                      </td>
                      <td data-label={t('CURRENT STOCK')} style={{ padding: '1.25rem 1rem', textAlign: 'right', whiteSpace: 'nowrap', color: 'var(--slate-700)', fontWeight: '700' }}>
                        {currentStockMap[entry.itemCode] ?? 0} {entry.unit}
                      </td>
                      <td data-label={t('ACTION')} style={{ padding: '1.25rem 1rem', textAlign: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                          <button onClick={() => setViewingItem(entry)} style={{ backgroundColor: 'var(--surface-bg)', border: '1px solid var(--divider)', borderRadius: '6px', padding: '0.5rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--success-text)' }}><Eye size={16} /></button>
                          {entry.isSiteOut ? (
                            <Link to="/site-out">{t('Site Out')}</Link>
                          ) : (
                            <>
                              <button onClick={() => handleEditDispatch(entry)} style={{ backgroundColor: 'var(--surface-bg)', border: '1px solid var(--divider)', borderRadius: '6px', padding: '0.5rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--slate-600)' }}><Edit size={16} /></button>
                              <button onClick={() => handleDeleteDispatch(entry.id)} style={{ backgroundColor: 'var(--danger-button)', border: 'none', borderRadius: '6px', padding: '0.5rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}><Trash2 size={16} /></button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {stockEntries.length === 0 && !loading && (
                    <tr>
                      <td colSpan="10" style={{ padding: '2rem', textAlign: 'center', color: 'var(--slate-400)' }}>
                        No stock out entries match the current filters.
                      </td>
                    </tr>
                  )}
                  {loading && (
                    <tr>
                      <td colSpan="10" style={{ padding: '2rem', textAlign: 'center', color: 'var(--slate-500)' }}>
                        Loading records...
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
              </div>

              {/* Pagination UI */}
              <div className="record-pagination" style={{ padding: '1.5rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--slate-500)', fontSize: '0.875rem' }}>
                <span>Showing {stockEntries.length} entries of {totalRecords} total</span>
                <div style={{ display: 'flex', gap: '0.25rem' }}>
                  <button
                    onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                    disabled={currentPage === 1}
                    style={{ padding: '0.35rem 0.75rem', border: '1px solid var(--divider)', borderRadius: '4px', backgroundColor: currentPage === 1 ? 'var(--slate-50)' : 'var(--surface-bg)', cursor: currentPage === 1 ? 'not-allowed' : 'pointer', color: 'var(--slate-500)' }}>
                    Previous
                  </button>
                  <span style={{ padding: '0.35rem 0.75rem', fontWeight: 'bold', color: 'var(--slate-900)' }}>
                    Page {currentPage} of {totalPages || 1}
                  </span>
                  <button
                    onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                    disabled={currentPage === totalPages || totalPages === 0}
                    style={{ padding: '0.35rem 0.75rem', border: '1px solid var(--divider)', borderRadius: '4px', backgroundColor: (currentPage === totalPages || totalPages === 0) ? 'var(--slate-50)' : 'var(--surface-bg)', cursor: (currentPage === totalPages || totalPages === 0) ? 'not-allowed' : 'pointer', color: 'var(--slate-500)' }}>
                    Next
                  </button>
                </div>
              </div>
            </>
          );
        })()}
      </div>



      {/* View Stock Out Modal */}
      {viewingItem && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.6)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 1000, padding: '1rem'
        }}>
          <div className="dialog-panel" style={{
            backgroundColor: 'var(--surface-bg)', borderRadius: '16px', width: '100%', maxWidth: '500px',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)', overflow: 'hidden'
          }}>
            <div style={{ padding: '1.5rem', borderBottom: '1px solid var(--divider)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 'bold', color: 'var(--slate-900)', margin: 0 }}>{t('Stock Out Details')}</h2>
              <button
                onClick={() => setViewingItem(null)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--slate-500)', display: 'flex' }}
              >
                <X size={20} />
              </button>
            </div>
            <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="detail-field" style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '1rem', borderBottom: '1px solid var(--divider)', paddingBottom: '0.75rem' }}>
                <span style={{ color: 'var(--slate-500)', fontWeight: '600' }}>Date:</span>
                <span style={{ color: 'var(--slate-900)' }}>{viewingItem.date}</span>
              </div>
              <div className="detail-field" style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '1rem', borderBottom: '1px solid var(--divider)', paddingBottom: '0.75rem' }}>
                <span style={{ color: 'var(--slate-500)', fontWeight: '600' }}>Item Code:</span>
                <span style={{ color: 'var(--slate-900)', fontWeight: 'bold' }}>{viewingItem.itemCode}</span>
              </div>
              <div className="detail-field" style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '1rem', borderBottom: '1px solid var(--divider)', paddingBottom: '0.75rem' }}>
                <span style={{ color: 'var(--slate-500)', fontWeight: '600' }}>Item Name:</span>
                <span style={{ color: 'var(--slate-900)' }}>{viewingItem.itemName}</span>
              </div>
              <div className="detail-field" style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '1rem', borderBottom: '1px solid var(--divider)', paddingBottom: '0.75rem' }}>
                <span style={{ color: 'var(--slate-500)', fontWeight: '600' }}>Category:</span>
                <span style={{ color: 'var(--slate-900)' }}>{viewingItem.category}</span>
              </div>
              <div className="detail-field" style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '1rem', borderBottom: '1px solid var(--divider)', paddingBottom: '0.75rem' }}>
                <span style={{ color: 'var(--slate-500)', fontWeight: '600' }}>Unit:</span>
                <span style={{ color: 'var(--slate-900)' }}>{viewingItem.unit}</span>
              </div>
              <div className="detail-field" style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '1rem', borderBottom: '1px solid var(--divider)', paddingBottom: '0.75rem' }}>
                <span style={{ color: 'var(--slate-500)', fontWeight: '600' }}>Handover To:</span>
                <span style={{ color: 'var(--slate-900)' }}>{viewingItem.handoverTo}</span>
              </div>
              <div className="detail-field" style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '1rem' }}>
                <span style={{ color: 'var(--slate-500)', fontWeight: '600' }}>Quantity Dispatched:</span>
                <span style={{ color: 'var(--danger-text)', fontWeight: 'bold' }}>- {viewingItem.quantity}</span>
              </div>
            </div>
            <div style={{ padding: '1.5rem', backgroundColor: 'var(--slate-50)', borderTop: '1px solid var(--divider)', display: 'flex', justifyContent: 'flex-end' }}>
              <button
                onClick={() => setViewingItem(null)}
                style={{
                  padding: '0.6rem 1.5rem', borderRadius: '8px', border: '1px solid var(--border-color)', backgroundColor: 'var(--surface-bg)',
                  color: 'var(--slate-600)', fontWeight: '600', cursor: 'pointer'
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Viewing Photo Modal (Slideshow) */}
      {viewingPhoto && viewingPhoto.photoUrl && getAllPhotos(viewingPhoto.photoUrl).length > 0 && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.8)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 10000, padding: '1rem', backdropFilter: 'blur(4px)'
        }}>
          <div style={{ position: 'relative', width: '100%', maxWidth: '600px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <button
              onClick={() => setViewingPhoto(null)}
              style={{ position: 'absolute', top: '-40px', right: '0', background: 'rgba(255,255,255,0.2)', color: 'white', border: 'none', borderRadius: '50%', width: '35px', height: '35px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', zIndex: 10, fontSize: '1.2rem' }}
            >
              ×
            </button>
            <div style={{ position: 'relative', width: '100%', backgroundColor: 'var(--surface-bg)', borderRadius: '12px', overflow: 'hidden', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)' }}>
              {(() => {
                const photos = getAllPhotos(viewingPhoto.photoUrl);
                return (
                  <>
                    <img src={photos[photoSlideIndex] || photos[0]} alt={viewingPhoto.itemName} style={{ width: '100%', display: 'block', maxHeight: '70vh', objectFit: 'contain', backgroundColor: 'var(--slate-100)' }} />

                    {photos.length > 1 && (
                      <>
                        <button onClick={(e) => { e.stopPropagation(); setPhotoSlideIndex(prev => prev === 0 ? photos.length - 1 : prev - 1); }} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', background: 'rgba(0,0,0,0.5)', color: 'white', border: 'none', borderRadius: '50%', width: '40px', height: '40px', cursor: 'pointer', fontSize: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>‹</button>
                        <button onClick={(e) => { e.stopPropagation(); setPhotoSlideIndex(prev => prev === photos.length - 1 ? 0 : prev + 1); }} style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'rgba(0,0,0,0.5)', color: 'white', border: 'none', borderRadius: '50%', width: '40px', height: '40px', cursor: 'pointer', fontSize: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>›</button>
                      </>
                    )}
                  </>
                );
              })()}
            </div>

            <div style={{ marginTop: '1rem', color: 'white', fontWeight: 'bold', fontSize: '1.1rem', textAlign: 'center' }}>
              {viewingPhoto.itemName}
            </div>
            {(() => {
              const photos = getAllPhotos(viewingPhoto.photoUrl);
              return photos.length > 1 ? (
                <div style={{ marginTop: '0.5rem', display: 'flex', gap: '0.5rem' }}>
                  {photos.map((_, idx) => (
                    <div key={idx} onClick={(e) => { e.stopPropagation(); setPhotoSlideIndex(idx); }} style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: idx === photoSlideIndex ? 'var(--primary-color)' : 'rgba(255,255,255,0.4)', cursor: 'pointer', transition: 'background-color 0.2s' }} />
                  ))}
                </div>
              ) : null;
            })()}
          </div>
        </div>
      )}

    </div>
  );
};

export default StockOut;
