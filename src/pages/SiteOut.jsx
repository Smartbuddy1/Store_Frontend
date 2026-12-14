import ItemThumbnail from '../components/ItemThumbnail';
import SearchableSelect from '../components/SearchableSelect';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import RequiredMark from '../components/RequiredMark';
import { Check, ClipboardList, Download, Edit, Eye, FileSpreadsheet, FileText, Hash, Package, RotateCcw, Search, Tag, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import Modal from '../components/Modal';
import api from '../utils/api';
import { exportToExcel } from '../utils/excelExport';
import { exportToPDF } from '../utils/pdfExport';
import { formatTime12h, t } from '../utils/translator';

const siteClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});

const newMovement = () => {
  const parts = Object.fromEntries(siteClock.formatToParts(new Date()).map(({ type, value }) => [type, value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}`, quantity: '' };
};

const displayQuantity = (quantity, unit) => `${Number(quantity.toPrecision(12))} ${unit}`;
const displayDate = (date) => date.slice(0, 10);
const quantityLimit = quantity => Number(quantity.toPrecision(15));
const historyColumns = ['Date', 'Site Location', 'Item Code', 'Item Name', 'Category (Auto)', 'Quantity Out', 'Actions'];
const returnColumns = ['Date', 'Site Location', 'Item Code', 'Item Name', 'Category (Auto)', 'Quantity Return', 'Actions'];
const returnHasChanged = (entry, original) => entry.itemCode !== original.itemCode || Number(entry.quantity) !== original.quantity ||
  (entry.condition || null) !== original.condition;

const siteOutReportRow = (record, separator) => ({
  'DATE & TIME': `${displayDate(record.date)} ${formatTime12h(record.time)}`.trimEnd(),
  'ITEM CODE': record.itemCode,
  'ITEM NAME': record.itemName,
  'CATEGORY': record.category || '',
  'SITE LOCATION': record.location || record.projectName || '',
  'HANDOVER TO': record.handoverTo || '',
  'QUANTITY OUT': record.quantity,
  'UNIT': record.unit,
  'RETURNS': record.returns.map(entry =>
    `${entry.itemCode} - ${entry.itemName}, ${displayQuantity(entry.quantity, entry.unit)}${entry.condition ? ` (${entry.condition})` : ''}`
  ).join(separator)
});

const getCoverPhoto = (photoData) => {
  const photo = photoData?.trim();
  if (!photo?.startsWith('[')) return photo;
  try {
    return JSON.parse(photo).find(url => typeof url === 'string' && url.trim());
  } catch {
    return undefined;
  }
};

const SiteOutDetails = ({ record, photoData, onReturn }) => {
  const fields = [
    ['Date', displayDate(record.date)],
    ['Time', formatTime12h(record.time)],
    ['Site Location', record.location],
    ...(record.projectName ? [['Project Name', record.projectName]] : []),
    ['Handover To', record.handoverTo],
    ['Quantity Out', displayQuantity(record.quantity, record.unit)],
    ['Returned', displayQuantity(record.returnedQuantity, record.unit)],
    ['Outstanding', displayQuantity(record.remainingQuantity, record.unit)]
  ];

  return (
    <div className="site-out-details">
      <div className="site-out-item-label">
        <ItemThumbnail src={getCoverPhoto(photoData)} itemName={record.itemName} />
        <div>
          <strong>{record.itemName}</strong>
          <span className="site-out-secondary">{record.itemCode}</span>
        </div>
      </div>
      <dl className="site-out-detail-fields">
        {fields.map(([label, value]) => (
          <div key={label}>
            <dt>{t(label)}</dt>
            <dd>{value || 'Ã¢â‚¬â€'}</dd>
          </div>
        ))}
      </dl>
      <section className="site-out-detail-returns" aria-labelledby="site-out-return-history-title">
        <h4 id="site-out-return-history-title">{t('Return history')}</h4>
        {record.returns.length > 0 ? (
          <ul>
            {record.returns.map(entry => (
              <li key={entry.id}>
                <strong>{entry.itemCode ?? record.itemCode} Ã¢â‚¬â€ {entry.itemName ?? record.itemName}</strong>
                <span className="site-out-secondary">
                  {displayDate(entry.date)} {formatTime12h(entry.time)} Ã‚Â· {displayQuantity(entry.quantity, entry.unit ?? record.unit)}
                  {entry.condition && ` Ã‚Â· ${t(entry.condition)}`}
                </span>
              </li>
            ))}
          </ul>
        ) : <p className="site-out-secondary">{t('No returns recorded.')}</p>}
      </section>
      <div className="site-out-actions">
        <button type="button" className="btn btn-secondary" onClick={onReturn}>
          <RotateCcw size={16} aria-hidden="true" />{t('Record Return')}
        </button>
      </div>
    </div>
  );
};

const DateTimeFields = ({ prefix, values, onChange, latestDate, earliestDate }) => (
  <>
    <div className="form-group">
      <label className="form-label" htmlFor={`${prefix}-date`}>{t('Date')}<RequiredMark /></label>
      <input id={`${prefix}-date`} className="form-input" type="date" value={values.date}
        min={earliestDate} max={latestDate} onChange={event => onChange('date', event.target.value)} required />
    </div>
    <div className="form-group">
      <label className="form-label" htmlFor={`${prefix}-time`}>{t('Time')}<RequiredMark /></label>
      <input id={`${prefix}-time`} className="form-input" type="time" value={values.time}
        onChange={event => onChange('time', event.target.value)} required />
    </div>
  </>
);

const SiteItemPicker = ({ id = 'site-out-item', label = 'Item Code', placeholder = 'e.g. E-001 (Click to search)',
  items, value, selectedText = value, onSelect, clearable, disabled, required }) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const picker = useRef(null);
  const trigger = useRef(null);
  const query = search.trim().toLowerCase();
  const matches = open ? items.filter(item =>
    item.item_code.toLowerCase().includes(query) || item.item_name.toLowerCase().includes(query)
  ) : [];

  useEffect(() => {
    if (!open) return;
    const dismissOutside = event => {
      if (!picker.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', dismissOutside);
    return () => document.removeEventListener('pointerdown', dismissOutside);
  }, [open]);

  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };
  const choose = itemCode => {
    onSelect(itemCode);
    close();
  };

  return (
    <div className="form-group site-out-item-picker" ref={picker}
      onBlur={event => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={event => {
        if (open && event.key === 'Escape') {
          event.preventDefault();
          close();
        }
      }}>
      <label className="form-label" htmlFor={id}>{t(label)}{required && <RequiredMark />}</label>
      <button id={id} ref={trigger} type="button" className="form-input site-out-item-trigger"
        disabled={disabled} aria-expanded={open} aria-controls={open ? `${id}-options` : undefined}
        aria-describedby={`${id}-value`}
        onClick={() => {
          setSearch('');
          setOpen(!open);
        }}>
        <Hash size={18} aria-hidden="true" />
        <span id={`${id}-value`} className={value ? undefined : 'site-out-item-placeholder'}>
          {selectedText || t(placeholder)}
        </span>
      </button>
      {open && (
        <div id={`${id}-options`} className="site-out-item-options">
          <div className="site-out-item-search">
            <input type="search" className="form-input" value={search} autoFocus
              aria-label={t('Search by Item Name or Code...')} placeholder={t('Item name or code...')}
              onChange={event => setSearch(event.target.value)}
              onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }} />
          </div>
          <div className="site-out-item-results">
            {clearable && value && (
              <button type="button" className="site-out-item-option" onClick={() => choose('')}>{t('Clear selection')}</button>
            )}
            {matches.map(item => (
              <button key={item.item_code} type="button" className="site-out-item-option"
                aria-pressed={item.item_code === value} onClick={() => choose(item.item_code)}>
                <strong>{item.item_code}</strong>
                <span>{item.item_name}</span>
              </button>
            ))}
            {matches.length === 0 && <p role="status">{t('No matching items found.')}</p>}
          </div>
        </div>
      )}
    </div>
  );
};

const ReturnCondition = ({ id, value, onChange, required = true }) => (
  <div className="form-group">
    <label className="form-label" htmlFor={id}>{t('Condition')}{required && <RequiredMark />}</label>
    <select id={id} className="form-input" value={value} onChange={event => onChange(event.target.value)} required={required}>
      <option value="">{t('Select condition')}</option>
      {['Good', 'Average', 'Bad'].map(condition => <option key={condition} value={condition}>{t(condition)}</option>)}
    </select>
  </div>
);

const SiteOut = () => {
  const [activeTab, setActiveTab] = useState('dispatch');
  const [dispatch, setDispatch] = useState(() => ({
    ...newMovement(), location: '', itemCode: '', staffId: ''
  }));
  const [dispatchItems, setDispatchItems] = useState([{ itemCode: '', quantity: '' }]);
  const [lastDispatchPdf, setLastDispatchPdf] = useState(null);
  const [items, setItems] = useState([]);
  const [staff, setStaff] = useState([]);
  const [stockStatus, setStockStatus] = useState('loading');
  const [staffStatus, setStaffStatus] = useState('loading');
  const [history, setHistory] = useState({ records: [], total: 0, totalPages: 0 });
  const [allRecords, setAllRecords] = useState([]);
  const [standaloneReturns, setStandaloneReturns] = useState([]);
  const [historyStatus, setHistoryStatus] = useState('loading');
  const [historyError, setHistoryError] = useState('');
  const [query, setQuery] = useState({
    search: '', category: '', handover_to: '', dateMode: 'fy', fiscalYear: '', from_date: '', to_date: '', page: 1
  });
  const [refresh, setRefresh] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [returnExporting, setReturnExporting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [edit, setEdit] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const formSection = useRef(null);
  const [viewingRecord, setViewingRecord] = useState(null);
  const [returnRowModal, setReturnRowModal] = useState(null);
  const [returnRecordDraft, setReturnRecordDraft] = useState(null);
  const [returnRecordSaving, setReturnRecordSaving] = useState(false);
  const [returnRecordError, setReturnRecordError] = useState('');
  const [returnDeletingId, setReturnDeletingId] = useState(null);
  const [returnValues, setReturnValues] = useState(null);
  const [returnSaving, setReturnSaving] = useState(false);
  const [returnError, setReturnError] = useState('');
  const [returnForm, setReturnForm] = useState(() => ({
    ...newMovement(), siteOutId: '', siteName: '', staffId: '', condition: ''
  }));
  const [returnItems, setReturnItems] = useState([{ itemCode: '', quantity: '' }]);
  const [lastReturnPdf, setLastReturnPdf] = useState(null);
  const [returnQuery, setReturnQuery] = useState({
    search: '', category: '', receivedFrom: '', dateMode: 'fy', fiscalYear: '', fromDate: '', toDate: ''
  });
  const historyParams = useMemo(() => {
    const { search, category, handover_to, dateMode, fiscalYear, from_date, to_date, page } = query;
    const params = { search, category, handover_to, page };
    if (dateMode === 'range') return { ...params, from_date, to_date };
    if (!fiscalYear) return params;
    return { ...params, from_date: `${fiscalYear}-04-01`, to_date: `${Number(fiscalYear) + 1}-03-31` };
  }, [query]);

  useEffect(() => {
    let active = true;
    setStockStatus('loading');
    api.currentStock.getAll().then(stock => {
      if (!active) return;
      setItems(stock);
      setStockStatus('ready');
    }).catch(() => {
      if (active) setStockStatus('error');
    });
    return () => { active = false; };
  }, [refresh]);

  useEffect(() => {
    let active = true;
    setStaffStatus('loading');
    api.staff.getAssignable().then(people => {
      if (!active) return;
      setStaff(people);
      setDispatch(previous => {
        if (!previous.staffId || people.some(person => person.id === previous.staffId)) return previous;
        return { ...previous, staffId: '' };
      });
      setStaffStatus('ready');
    }).catch(() => {
      if (active) setStaffStatus('error');
    });
    return () => { active = false; };
  }, [refresh]);

  useEffect(() => {
    let active = true;
    setHistoryStatus('loading');
    api.siteOut.getAll(historyParams).then(data => {
      if (!active) return;
      const lastPage = Math.max(1, data.totalPages);
      if (historyParams.page > lastPage) {
        setQuery(previous => ({ ...previous, page: lastPage }));
        return;
      }
      setHistory(data);
      setHistoryStatus('ready');
    }).catch(error => {
      if (!active) return;
      setHistoryError(error.message);
      setHistoryStatus('error');
    });
    return () => { active = false; };
  }, [historyParams, refresh]);

  useEffect(() => {
    let active = true;
    api.siteOut.getAll({ export: true }).then(data => {
      if (active) {
        setAllRecords(data.records);
        setStandaloneReturns(data.standaloneReturns || []);
      }
    }).catch(() => {
      if (active) {
        setAllRecords([]);
        setStandaloneReturns([]);
      }
    });
    return () => { active = false; };
  }, [refresh]);

  const updateDispatch = (key, value) => {
    if (edit) {
      setEdit(previous => ({ ...previous, values: { ...previous.values, [key]: value } }));
    } else {
      setDispatch(previous => ({ ...previous, [key]: value }));
    }
  };
  const updateEditedReturn = (id, key, value) => setEdit(previous => ({
    ...previous,
    returns: previous.returns.map(entry => entry.id === id ? { ...entry, [key]: value } : entry)
  }));
  const updateReturn = (key, value) => setReturnValues(previous => ({ ...previous, [key]: value }));
  const updateFilter = (key, value) => setQuery(previous => ({ ...previous, [key]: value, page: 1 }));
  const reload = () => setRefresh(previous => previous + 1);
  const today = newMovement().date;
  const currentFiscalYear = Number(today.slice(0, 4)) - (Number(today.slice(5, 7)) < 4 ? 1 : 0);
  const categories = [...new Set([
    query.category, ...items.map(item => item.category), ...history.records.map(record => record.category)
  ].filter(Boolean))].sort();
  const handoverNames = [...new Set([
    query.handover_to, ...staff.map(person => person.name), ...history.records.map(record => record.handoverTo)
  ].filter(Boolean))].sort();
  const formValues = edit?.values ?? dispatch;
  const itemsByCode = useMemo(() => new Map(items.map(item => [item.item_code, item])), [items]);
  const selectedItem = itemsByCode.get(formValues.itemCode);
  const returnCategories = [...new Set([
    ...allRecords.flatMap(record => record.returns.map(entry => entry.category)),
    ...standaloneReturns.map(entry => entry.category)
  ].filter(Boolean))].sort();
  const receivedFromOptions = [...new Set([
    ...allRecords.flatMap(record => record.returns.map(entry => entry.receivedFrom)),
    ...standaloneReturns.map(entry => entry.receivedFrom)
  ].filter(Boolean))].sort();
  const returnSearch = returnQuery.search.trim().toLowerCase();
  const returnedRows = [...allRecords.flatMap(record => record.returns.map(entry => ({
    ...entry, location: record.location || record.projectName || '', siteOutId: record.id,
    receivedFrom: entry.receivedFrom || ''
  }))), ...standaloneReturns].filter(entry => {
    const matchesSearch = !returnSearch || [entry.itemCode, entry.itemName, entry.location, entry.receivedFrom]
      .some(value => value?.toLowerCase().includes(returnSearch));
    const matchesCategory = !returnQuery.category || entry.category === returnQuery.category;
    const matchesPerson = !returnQuery.receivedFrom || entry.receivedFrom === returnQuery.receivedFrom;
    const fromDate = returnQuery.dateMode === 'range' ? returnQuery.fromDate :
      returnQuery.fiscalYear ? `${returnQuery.fiscalYear}-04-01` : '';
    const toDate = returnQuery.dateMode === 'range' ? returnQuery.toDate :
      returnQuery.fiscalYear ? `${Number(returnQuery.fiscalYear) + 1}-03-31` : '';
    const date = displayDate(entry.date);
    return matchesSearch && matchesCategory && matchesPerson &&
      (!fromDate || date >= fromDate) && (!toDate || date <= toDate);
  });
  const previousQuantity = edit?.record.itemCode === formValues.itemCode ? edit.record.quantity : 0;
  const maxQuantity = selectedItem ? Math.max(0, quantityLimit(selectedItem.current_qty + previousQuantity)) : undefined;
  const firstReturn = edit?.record.returns[0];
  const recordedHandover = edit && !edit.record.staffId && edit.record.handoverTo;
  const canSelectStaff = staffStatus === 'ready' && (staff.length > 0 || Boolean(recordedHandover));
  const staffPlaceholder = staffStatus === 'loading' ? 'Loading staff and helpersÃ¢â‚¬Â¦' :
    staffStatus === 'ready' && staff.length === 0 ? 'No staff or helpers found.' : 'Select staff or helper';
  const loadErrors = [
    stockStatus === 'error' && t('Could not load current stock.'),
    staffStatus === 'error' && t('Could not load staff and helpers.')
  ].filter(Boolean).join(' ');

  const generateDispatchPdf = async () => {
    const hasDraft = dispatchItems.some(row => row.itemCode || row.quantity);
    const batch = hasDraft
      ? { values: dispatch, items: dispatchItems }
      : lastDispatchPdf;
    if (!batch?.items?.length) {
      toast.error(t('Save or select Site Out items before generating the PDF.'));
      return;
    }
    if (!batch.items.every(row => row.itemCode && Number(row.quantity) > 0)) {
      toast.error(t('Select an item and enter a valid quantity for every row.'));
      return;
    }
    const selectedStaff = staff.find(person => person.id === batch.values.staffId);
    const rows = batch.items.map(row => {
      const item = itemsByCode.get(row.itemCode);
      return [batch.values.date, formatTime12h(batch.values.time), batch.values.location,
        selectedStaff?.name || '', item?.item_code || row.itemCode, item?.item_name || '',
        item?.category || '', row.quantity, item?.unit || ''];
    });
    await exportToPDF(`Site Out - ${batch.values.location}`, [
      'Date', 'Time', 'Site Location', 'Handover To', 'Item Code', 'Item Name', 'Category', 'Quantity Out', 'Unit'
    ], rows, `site_out_${batch.values.date}.pdf`);
  };

  const saveDispatch = async (event) => {
    event.preventDefault();
    const validItems = dispatchItems.filter(row => row.itemCode && Number(row.quantity) > 0);
    if (validItems.length !== dispatchItems.length || !validItems.length) {
      toast.error(t('Select an item and enter a valid quantity for every row.'));
      return;
    }
    setSaving(true);
    try {
      if (edit) {
        const updatedReturns = edit.returns.filter((entry, index) => returnHasChanged(entry, edit.record.returns[index]))
          .map(({ id, itemCode, quantity, condition }) => ({ id, itemCode, quantity, condition }));
        await api.siteOut.update(edit.record.id, { ...formValues, returns: updatedReturns });
        setEdit(null);
        toast.success(t('Site Out updated.'));
      } else {
        await api.siteOut.createBatch({
          ...dispatch,
          items: validItems.map(({ itemCode, quantity }) => ({ itemCode, quantity }))
        });
        setLastDispatchPdf({
          values: { ...dispatch },
          items: validItems.map(row => ({ ...row }))
        });
        setDispatchItems([{ itemCode: '', quantity: '' }]);
        setQuery(previous => ({ ...previous, page: 1 }));
        toast.success(t('Site Out saved.'));
      }
      reload();
    } catch (error) {
      toast.error(t(error.message));
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (record) => {
    setEdit({
      record,
      returns: record.returns.map(entry => ({ ...entry, quantity: String(entry.quantity), condition: entry.condition ?? '' })),
      values: {
        date: displayDate(record.date), time: record.time, quantity: record.quantity,
        itemCode: record.itemCode, location: record.location ?? '',
        staffId: record.staffId ?? (record.handoverTo ? null : '')
      }
    });
    formSection.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    formSection.current?.querySelector('h2')?.focus({ preventScroll: true });
  };

  const exportReport = async (format) => {
    setExporting(true);
    try {
      const { records } = await api.siteOut.getAll({ ...historyParams, export: true });
      if (!records.length) {
        toast.error(t('No Site Out records found.'));
        return;
      }
      const rows = records.map(record => siteOutReportRow(record, format === 'pdf' ? '\n' : ' | '));
      if (format === 'pdf') {
        await exportToPDF('Site Out Report', Object.keys(rows[0]), rows.map(Object.values), 'site_out.pdf');
      } else {
        exportToExcel(rows, 'SiteOut', 'site_out.xlsx');
      }
    } catch (error) {
      toast.error(t(error.message));
    } finally {
      setExporting(false);
    }
  };

  const deleteEntry = async (record) => {
    const message = record.returns.length
      ? 'Delete this Site Out entry and its linked returns? Stock will be adjusted.'
      : 'Delete this Site Out entry and restore its stock?';
    if (!window.confirm(t(message))) return;
    setDeletingId(record.id);
    try {
      await api.siteOut.delete(record.id);
      setEdit(previous => previous?.record.id === record.id ? null : previous);
      reload();
      toast.success(t('Site Out deleted.'));
    } catch (error) {
      toast.error(t(error.message));
    } finally {
      setDeletingId(null);
    }
  };

  const openReturn = () => {
    if (!viewingRecord) return;
    setReturnForm(previous => ({
      ...previous, siteOutId: viewingRecord.id,
      siteName: viewingRecord.location || viewingRecord.projectName || ''
    }));
    setReturnItems([{ itemCode: viewingRecord.itemCode, quantity: '' }]);
    setViewingRecord(null);
    setActiveTab('returns');
  };

  const generateReturnPdf = async () => {
    const hasDraft = returnItems.some(row => row.itemCode || row.quantity);
    const batch = hasDraft
      ? { values: returnForm, items: returnItems }
      : lastReturnPdf;
    if (!batch?.items?.length) {
      toast.error(t('Save or select Site Return items before generating the PDF.'));
      return;
    }
    if (!batch.items.every(row => row.itemCode && Number(row.quantity) > 0)) {
      toast.error(t('Select an item and enter a valid quantity for every row.'));
      return;
    }
    if (!batch.values.siteName?.trim()) {
      toast.error(t('Enter the site name before generating the PDF.'));
      return;
    }
    const selectedStaff = staff.find(person => person.id === batch.values.staffId);
    const rows = batch.items.map(row => {
      const item = itemsByCode.get(row.itemCode);
      return [batch.values.date, formatTime12h(batch.values.time), batch.values.siteName,
        item?.item_code || row.itemCode, item?.item_name || '', item?.category || '', row.quantity,
        item?.unit || '', batch.values.condition, selectedStaff?.name || ''];
    });
    await exportToPDF(`Site Returns - ${batch.values.siteName}`, [
      'Date', 'Time', 'Site Name', 'Item Code', 'Item Name', 'Category', 'Quantity Return', 'Unit', 'Condition', 'Received From'
    ], rows, `site_returns_${batch.values.date}.pdf`);
  };

  const closeDetails = () => {
    if (returnSaving) return;
    if (returnValues) setReturnValues(null);
    else setViewingRecord(null);
  };

  const saveReturn = async (event) => {
    event.preventDefault();
    setReturnSaving(true);
    setReturnError('');
    try {
      const validItems = returnItems.filter(row => row.itemCode && Number(row.quantity) > 0);
      if (!validItems.length || validItems.length !== returnItems.length) {
        throw new Error(t('Select an item and enter a valid quantity for every row.'));
      }
      const selectedStaff = staff.find(person => person.id === returnForm.staffId);
      const items = validItems.map(row => {
        const siteName = returnForm.siteName.trim().toLowerCase();
        const linkedRecord = allRecords.find(record =>
          record.itemCode === row.itemCode &&
          (record.location || record.projectName || '').trim().toLowerCase() === siteName
        );
        return { ...row, siteOutId: linkedRecord?.id || null };
      });
      await api.siteOut.createReturnsBatch({
        ...returnForm,
        receivedFrom: selectedStaff?.name || '',
        items
      });
      setLastReturnPdf({
        values: { ...returnForm },
        items: validItems.map(row => ({ ...row }))
      });
      setReturnItems([{ itemCode: '', quantity: '' }]);
      setReturnForm({ ...newMovement(), siteOutId: '', siteName: '', staffId: '', condition: '' });
      reload();
      toast.success(t('Site return saved.'));
    } catch (error) {
      setReturnError(error.message);
    } finally {
      setReturnSaving(false);
    }
  };

  const openReturnRow = (entry, mode) => {
    setReturnRecordError('');
    setReturnRowModal({ mode, entry });
    if (mode === 'edit') {
      setReturnRecordDraft({
        id: entry.id,
        siteOutId: entry.siteOutId || '',
        date: displayDate(entry.date),
        time: entry.time || '09:00',
        siteName: entry.location || entry.siteName || '',
        itemCode: entry.itemCode,
        quantity: String(entry.quantity),
        condition: entry.condition || '',
        receivedFrom: entry.receivedFrom || ''
      });
    }
  };

  const closeReturnRow = () => {
    if (returnRecordSaving) return;
    setReturnRowModal(null);
    setReturnRecordDraft(null);
    setReturnRecordError('');
  };

  const saveReturnRecord = async event => {
    event.preventDefault();
    if (!returnRecordDraft) return;
    setReturnRecordSaving(true);
    setReturnRecordError('');
    try {
      await api.siteOut.updateReturn(returnRecordDraft.id, {
        date: returnRecordDraft.date,
        time: returnRecordDraft.time,
        siteName: returnRecordDraft.siteName,
        itemCode: returnRecordDraft.itemCode,
        quantity: returnRecordDraft.quantity,
        condition: returnRecordDraft.condition,
        receivedFrom: returnRecordDraft.receivedFrom
      });
      reload();
      setReturnRowModal(null);
      setReturnRecordDraft(null);
      toast.success(t('Site Return updated.'));
    } catch (error) {
      setReturnRecordError(error.message);
    } finally {
      setReturnRecordSaving(false);
    }
  };

  const deleteReturnRecord = async entry => {
    if (!window.confirm(t('Delete this Site Return record?'))) return;
    setReturnDeletingId(entry.id);
    try {
      await api.siteOut.deleteReturn(entry.id);
      reload();
      toast.success(t('Site Return deleted.'));
    } catch (error) {
      toast.error(t(error.message));
    } finally {
      setReturnDeletingId(null);
    }
  };

  const exportReturns = async format => {
    setReturnExporting(true);
    try {
      const rows = returnedRows.map(entry => ({
        'DATE': displayDate(entry.date),
        'TIME': formatTime12h(entry.time),
        'SITE LOCATION': entry.location || '',
        'ITEM CODE': entry.itemCode,
        'ITEM NAME': entry.itemName,
        'QUANTITY RETURN': entry.quantity,
        'UNIT': entry.unit,
        'RECEIVED FROM': entry.receivedFrom || '',
        'CONDITION': entry.condition || ''
      }));
      if (!rows.length) {
        toast.error(t('No Site Returns records found.'));
        return;
      }
      if (format === 'pdf') {
        await exportToPDF('Site Returns Report', Object.keys(rows[0]), rows.map(Object.values), 'site_returns.pdf');
      } else {
        exportToExcel(rows, 'SiteReturns', 'site_returns.xlsx');
      }
    } catch (error) {
      toast.error(t(error.message));
    } finally {
      setReturnExporting(false);
    }
  };

  return (
    <div className="site-out-page">
      <h1>{t('Site Out')}</h1>

      <div className="site-out-tabs" role="tablist" aria-label={t('Site movement type')}>
        {[
          ['dispatch', 'Site Out'],
          ['returns', 'Site Returns']
        ].map(([tab, label]) => (
          <button key={tab} id={`site-out-tab-${tab}`} type="button" role="tab"
            aria-selected={activeTab === tab} aria-controls={`site-out-panel-${tab}`}
            className={`site-out-tab${activeTab === tab ? ' active' : ''}`}
            onClick={() => { setActiveTab(tab); setEdit(null); }}>
            {t(label)}
          </button>
        ))}
      </div>

      {activeTab === 'dispatch' && <div id="site-out-panel-dispatch" role="tabpanel" aria-labelledby="site-out-tab-dispatch">
      <section className="site-out-panel site-out-editor" ref={formSection} aria-labelledby="site-out-form-title">
        <h2 id="site-out-form-title" tabIndex={-1}><Package size={20} aria-hidden="true" />{t(edit ? 'Edit Site Out' : 'Record Site Out')}</h2>
        {loadErrors && (
          <p role="alert">{loadErrors} <button type="button" className="btn btn-secondary" onClick={reload}>{t('Retry')}</button></p>
        )}
        <form className="site-out-dispatch-form" onSubmit={saveDispatch}>
          <div className="site-out-fields">
            <DateTimeFields prefix="site-out" values={formValues} onChange={updateDispatch}
              latestDate={firstReturn ? displayDate(firstReturn.date) : today} />
            {edit ? <SiteItemPicker items={items} value={formValues.itemCode} onSelect={code => updateDispatch('itemCode', code)} required
              disabled={stockStatus !== 'ready' || saving || Boolean(firstReturn)} /> : dispatchItems.map((row, index) => {
                const item = itemsByCode.get(row.itemCode);
                return <div className="site-out-item-row" key={index}>
                  <div className="site-out-item-row-heading">
                    <strong>{t('Item')} {index + 1}</strong>
                    {row.itemCode && <span className="site-out-item-selected"><Check size={15} aria-hidden="true" />{t('Selected')}</span>}
                  </div>
                  <SiteItemPicker id={`site-out-item-${index}`} items={items} value={row.itemCode}
                    selectedText={item ? `${item.item_code} ${item.item_name}` : row.itemCode} required
                    onSelect={itemCode => setDispatchItems(previous => previous.map((entry, i) => i === index ? { ...entry, itemCode } : entry))}
                    disabled={stockStatus !== 'ready' || saving} />
                  <div className="form-group">
                    <label className="form-label" htmlFor={`site-out-quantity-${index}`}>{t('Quantity Out')} ({t('Item')} {index + 1})<RequiredMark /></label>
                    <input id={`site-out-quantity-${index}`} className="form-input" type="number" min="0" step="any"
                      value={row.quantity} placeholder={t('Enter dispatch quantity')}
                      onChange={event => setDispatchItems(previous => previous.map((entry, i) => i === index ? { ...entry, quantity: event.target.value } : entry))} required />
                  </div>
                  {dispatchItems.length > 1 && <button type="button" className="btn btn-secondary"
                    onClick={() => setDispatchItems(previous => previous.filter((_, i) => i !== index))}>{t('Remove Item')}</button>}
                </div>;
              })}
            <div className="form-group">
              <label className="form-label" htmlFor="site-out-location">{t('Site Location')}<RequiredMark /></label>
              <input id="site-out-location" className="form-input" value={formValues.location} maxLength={200}
                placeholder={t('Enter site location')} onChange={event => updateDispatch('location', event.target.value)} required />
            </div>
            {edit && <div className="form-group">
              <label className="form-label" htmlFor="site-out-quantity">{t('Quantity Out')}<RequiredMark /></label>
              <input id="site-out-quantity" className="form-input" type="number"
                min="0" max={maxQuantity} step="any" value={formValues.quantity}
                placeholder={t('Enter dispatch quantity')} onChange={event => updateDispatch('quantity', event.target.value)} required />
              {edit && previousQuantity > 0 && selectedItem && (
                <small className="site-out-secondary">{t('Available for this dispatch')} {displayQuantity(maxQuantity, selectedItem.unit)}</small>
              )}
            </div>}
            <div className="form-group">
              <label className="form-label" htmlFor="site-out-staff">{t('Handover To')}<RequiredMark /></label>
              <SearchableSelect id="site-out-staff" className="form-input stock-person-select" value={formValues.staffId ?? 'recorded'}
                onValueChange={nextValue => updateDispatch('staffId', nextValue === 'recorded' ? null : nextValue)}
                disabled={!canSelectStaff || saving} required>
                <option value="">{t(staffPlaceholder)}</option>
                {recordedHandover && <option value="recorded">{recordedHandover}</option>}
                {staff.map(person => <option key={person.id} value={person.id}>{person.name}{person.type && ` (${person.type})`}</option>)}
              </SearchableSelect>
            </div>
          </div>
          {edit?.returns.length > 0 && (
            <section className="site-out-edit-returns" aria-labelledby="site-out-edit-returns-title">
              <h3 id="site-out-edit-returns-title">{t('Return history')}</h3>
              {edit.returns.map((entry, index) => {
                const item = itemsByCode.get(entry.itemCode);
                return (
                  <div className="site-out-fields site-out-edit-return" key={entry.id}>
                    <div>
                      <SiteItemPicker id={`site-out-edit-return-item-${entry.id}`} label="Returned Item" required
                        items={items} value={entry.itemCode} selectedText={`${entry.itemCode} ${item?.item_name ?? entry.itemName}`}
                        disabled={saving || stockStatus !== 'ready'}
                        onSelect={code => updateEditedReturn(entry.id, 'itemCode', code)} />
                      <span className="site-out-secondary">{displayDate(entry.date)} {formatTime12h(entry.time)}</span>
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor={`site-out-edit-return-quantity-${entry.id}`}>
                        {t('Return Quantity')} ({item?.unit ?? entry.unit})<RequiredMark />
                      </label>
                      <input id={`site-out-edit-return-quantity-${entry.id}`} className="form-input" type="number"
                        min="0" step="any" value={entry.quantity} placeholder={t('Enter return quantity')}
                        onChange={event => updateEditedReturn(entry.id, 'quantity', event.target.value)} required />
                    </div>
                    <ReturnCondition id={`site-out-edit-return-condition-${entry.id}`} value={entry.condition}
                      required={Boolean(edit.record.returns[index].condition) || returnHasChanged(entry, edit.record.returns[index])}
                      onChange={value => updateEditedReturn(entry.id, 'condition', value)} />
                  </div>
                );
              })}
            </section>
          )}
          <div className="site-out-actions">
            {!edit && <span className="site-out-selected-count" aria-live="polite">
              {dispatchItems.filter(row => row.itemCode).length} {t(dispatchItems.filter(row => row.itemCode).length === 1 ? 'item selected' : 'items selected')}
            </span>}
            {!edit && <button type="button" className="btn btn-secondary"
              onClick={() => setDispatchItems(previous => [...previous, { itemCode: '', quantity: '' }])}>{t('Add Item')}</button>}
            {!edit && <button type="button" className="btn btn-secondary"
              onClick={generateDispatchPdf} disabled={saving || stockStatus !== 'ready'}>
              <FileText size={17} aria-hidden="true" />{t('Generate PDF')}
            </button>}
            {edit && <button type="button" className="btn btn-secondary" onClick={() => setEdit(null)} disabled={saving}>{t('Cancel')}</button>}
            <button type="submit" className="btn btn-primary" disabled={saving || stockStatus !== 'ready' || !canSelectStaff}>
              {t(saving ? 'SavingÃ¢â‚¬Â¦' : edit ? 'Save Changes' : 'Save Site Out')}
            </button>
          </div>
        </form>
      </section>
      </div>}

      {activeTab === 'returns' && <section id="site-out-panel-returns" role="tabpanel"
        aria-labelledby="site-out-tab-returns" className="site-out-panel">
        <h2><RotateCcw size={20} aria-hidden="true" />{t('Site Returns')}</h2>
        {loadErrors && <p role="alert">{loadErrors} <button type="button" className="btn btn-secondary" onClick={reload}>{t('Retry')}</button></p>}
        <form className="site-out-dispatch-form" onSubmit={saveReturn}>
          <div className="site-out-fields">
            <DateTimeFields prefix="site-return-form" values={returnForm} onChange={(key, value) =>
              setReturnForm(previous => ({ ...previous, [key]: value }))} latestDate={today} />
            {returnItems.map((row, index) => {
              const item = itemsByCode.get(row.itemCode);
              return <div className="site-out-item-row" key={index}>
                <div className="site-out-item-row-heading">
                  <strong>{t('Item')} {index + 1}</strong>
                  {row.itemCode && <span className="site-out-item-selected"><Check size={15} aria-hidden="true" />{t('Selected')}</span>}
                </div>
                <SiteItemPicker id={`site-return-form-item-${index}`} label="Returned Item" items={items}
                  value={row.itemCode}
                  selectedText={item ? `${item.item_code} ${item.item_name}` : row.itemCode}
                  onSelect={itemCode => {
                    const matches = allRecords.filter(record =>
                      (record.location || record.projectName || '').trim().toLowerCase() === returnForm.siteName.trim().toLowerCase()
                    );
                    const matchingRecord = matches.find(record => record.itemCode === itemCode) || matches[0];
                    setReturnForm(previous => ({ ...previous, siteOutId: matchingRecord?.id || '' }));
                    setReturnItems(previous => previous.map((entry, i) =>
                      i === index ? { ...entry, itemCode } : entry));
                  }}
                  disabled={stockStatus !== 'ready' || returnSaving} required />
                <div className="form-group">
                  <label className="form-label" htmlFor={`site-return-quantity-${index}`}>
                    {t('Quantity Return')} ({t('Item')} {index + 1}){item?.unit && ` (${item.unit})`}<RequiredMark />
                  </label>
                  <input id={`site-return-quantity-${index}`} className="form-input" type="number" min="0" step="any"
                    value={row.quantity} placeholder={t('Enter return quantity')}
                    onChange={event => setReturnItems(previous => previous.map((entry, i) =>
                      i === index ? { ...entry, quantity: event.target.value } : entry))} required />
                </div>
                {returnItems.length > 1 && <button type="button" className="btn btn-secondary"
                  onClick={() => setReturnItems(previous => previous.filter((_, i) => i !== index))}>{t('Remove Item')}</button>}
              </div>;
            })}
            <div className="form-group">
              <label className="form-label" htmlFor="site-return-site-name">{t('Site Name')}<RequiredMark /></label>
              <input id="site-return-site-name" className="form-input" value={returnForm.siteName}
                placeholder={t('Enter site name')}
                onChange={event => {
                  const siteName = event.target.value;
                  const matches = allRecords.filter(record =>
                    (record.location || record.projectName || '').trim().toLowerCase() === siteName.trim().toLowerCase()
                  );
                  const firstItemCode = returnItems.find(row => row.itemCode)?.itemCode;
                  const matchingRecord = matches.find(record => record.itemCode === firstItemCode) || matches[0];
                  setReturnForm(previous => ({
                    ...previous, siteName, siteOutId: matchingRecord?.id || ''
                  }));
                }}
                disabled={returnSaving} required />
              {returnForm.siteName && !returnItems.some(row => allRecords.some(record =>
                record.itemCode === row.itemCode &&
                (record.location || record.projectName || '').trim().toLowerCase() === returnForm.siteName.trim().toLowerCase()
              )) && (
                <small className="site-out-secondary">{t('No matching Site Out item found; this return will be saved as a standalone Site Return.')}</small>
              )}
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="site-return-received-from">{t('Received From')}<RequiredMark /></label>
              <SearchableSelect id="site-return-received-from" className="form-input stock-person-select" value={returnForm.staffId}
                onValueChange={nextValue => setReturnForm(previous => ({ ...previous, staffId: nextValue }))}
                disabled={staffStatus !== 'ready' || returnSaving} required>
                <option value="">{t(staffPlaceholder)}</option>
                {staff.map(person => <option key={person.id} value={person.id}>{person.name}{person.type && ` (${person.type})`}</option>)}
              </SearchableSelect>
            </div>
            <ReturnCondition id="site-return-condition" value={returnForm.condition}
              onChange={condition => setReturnForm(previous => ({ ...previous, condition }))} />
          </div>
          {returnError && <p role="alert" className="auth-error">{t(returnError)}</p>}
          <div className="site-out-actions">
            <span className="site-out-selected-count" aria-live="polite">
              {returnItems.filter(row => row.itemCode).length} {t(returnItems.filter(row => row.itemCode).length === 1 ? 'item selected' : 'items selected')}
            </span>
            <button type="button" className="btn btn-secondary"
              onClick={() => setReturnItems(previous => [...previous, { itemCode: '', quantity: '' }])}>{t('Add Item')}</button>
            <button type="button" className="btn btn-secondary"
              onClick={generateReturnPdf} disabled={returnSaving || stockStatus !== 'ready'}>
              <FileText size={17} aria-hidden="true" />{t('Generate PDF')}
            </button>
            <button type="submit" className="btn btn-primary"
              disabled={returnSaving || stockStatus !== 'ready' || staffStatus !== 'ready' ||
                !returnForm.siteName.trim()}>
              {returnSaving ? t('SavingÃ¢â‚¬Â¦') : t('Save Return')}
            </button>
          </div>
        </form>
        <section className="site-out-return-history" aria-labelledby="site-return-history-title">
          <section className="site-out-panel" aria-labelledby="site-return-history-title">
          <h2 id="site-return-history-title"><ClipboardList size={20} aria-hidden="true" />{t('Site Returns Records')}
            <small className="site-out-count">{returnedRows.length} {t('records')}</small>
          </h2>
          <div className="site-out-export-actions">
            <button type="button" className="site-out-export-pdf" onClick={() => exportReturns('pdf')}
              disabled={returnExporting || !returnedRows.length}><Download size={18} aria-hidden="true" /> PDF</button>
            <button type="button" className="site-out-export-excel" onClick={() => exportReturns('excel')}
              disabled={returnExporting || !returnedRows.length}><FileSpreadsheet size={18} aria-hidden="true" /> Excel</button>
          </div>
          <div className="site-out-search-filters">
            <div className="site-out-search-input">
              <Search size={18} aria-hidden="true" />
              <input className="form-input" type="search" aria-label={t('Search')}
                placeholder={t('Item name or code...')} value={returnQuery.search}
                onChange={event => setReturnQuery(previous => ({ ...previous, search: event.target.value }))} />
            </div>
            <select className="form-input" aria-label={t('All Categories')} value={returnQuery.category}
              onChange={event => setReturnQuery(previous => ({ ...previous, category: event.target.value }))}>
              <option value="">{t('All Categories')}</option>
              {returnCategories.map(category => <option key={category} value={category}>{category}</option>)}
            </select>
            <SearchableSelect className="form-input stock-person-select" aria-label={t('All Staff/Helpers')} value={returnQuery.receivedFrom}
              onValueChange={nextValue => setReturnQuery(previous => ({ ...previous, receivedFrom: nextValue }))}>
              <option value="">{t('All Staff/Helpers')}</option>
              {receivedFromOptions.map(name => <option key={name} value={name}>{name}</option>)}
            </SearchableSelect>
          </div>
          <div className="site-out-date-filters">
            <fieldset>
              <legend className="form-label">{t('Filter Type')}</legend>
              <div className="site-out-date-modes">
                <label><input type="radio" name="site-return-date-mode" checked={returnQuery.dateMode === 'fy'}
                  onChange={() => setReturnQuery(previous => ({ ...previous, dateMode: 'fy' }))} />{t('Financial Year')}</label>
                <label><input type="radio" name="site-return-date-mode" checked={returnQuery.dateMode === 'range'}
                  onChange={() => setReturnQuery(previous => ({ ...previous, dateMode: 'range' }))} />{t('Date Range')}</label>
              </div>
            </fieldset>
            {returnQuery.dateMode === 'fy' ? (
              <div className="site-out-fiscal-year">
                <label className="form-label" htmlFor="site-return-fy">{t('Financial Year')}</label>
                <select id="site-return-fy" className="form-input" value={returnQuery.fiscalYear}
                  onChange={event => setReturnQuery(previous => ({ ...previous, fiscalYear: event.target.value }))}>
                  <option value="">{t('-- Select FY --')}</option>
                  {['Current FY', 'Last FY', 'Previous FY'].map((label, index) => {
                    const year = currentFiscalYear - index;
                    return <option key={year} value={year}>{label} ({year}-{String(year + 1).slice(-2)})</option>;
                  })}
                </select>
              </div>
            ) : (
              <div className="site-out-date-range">
                <label className="form-label">{t('From')}<input type="date" className="form-input" value={returnQuery.fromDate}
                  onChange={event => setReturnQuery(previous => ({ ...previous, fromDate: event.target.value }))} /></label>
                <label className="form-label">{t('To')}<input type="date" className="form-input" value={returnQuery.toDate}
                  onChange={event => setReturnQuery(previous => ({ ...previous, toDate: event.target.value }))} /></label>
              </div>
            )}
          </div>
          <div className="site-out-table"><table className="premium-table record-table">
            <thead><tr>{returnColumns.map(label => <th key={label}>{t(label)}</th>)}</tr></thead>
            <tbody>
              {historyStatus === 'loading' && <tr><td colSpan={returnColumns.length} role="status">{t('Loading Site ReturnsÃ¢â‚¬Â¦')}</td></tr>}
              {historyStatus === 'error' && <tr><td colSpan={returnColumns.length} role="alert">{t(historyError)}</td></tr>}
              {historyStatus === 'ready' && returnedRows.length === 0 && <tr><td colSpan={returnColumns.length}>{t('No Site Returns records found.')}</td></tr>}
              {returnedRows.map(entry => <tr key={entry.id}>
                <td data-label={t('Date')}>{displayDate(entry.date)}</td>
                <td data-label={t('Site Location')}>{entry.location || 'Ã¢â‚¬â€'}</td>
                <td data-label={t('Item Code')}>{entry.itemCode}</td>
                <td data-label={t('Item Name')}>
                  <div className="site-out-item-label">
                    <ItemThumbnail src={getCoverPhoto(itemsByCode.get(entry.itemCode)?.photo_url)} itemName={entry.itemName} />
                    <strong>{entry.itemName}</strong>
                  </div>
                </td>
                <td data-label={t('Category')}>{entry.category ? <span className="site-out-category-badge">{entry.category}</span> : 'Ã¢â‚¬â€'}</td>
                <td data-label={t('Quantity Return')}>{displayQuantity(entry.quantity, entry.unit)}</td>
                <td data-label={t('Actions')}>
                  <div className="site-out-record-actions">
                    <button type="button" className="btn btn-secondary site-out-action-icon site-out-view"
                      aria-label={t('View Site Return details')} title={t('View Site Return details')}
                      onClick={() => openReturnRow(entry, 'view')} disabled={returnDeletingId === entry.id}>
                      <Eye size={16} aria-hidden="true" />
                    </button>
                    <button type="button" className="btn btn-secondary site-out-action-icon"
                      aria-label={t('Edit Site Return')} title={t('Edit Site Return')}
                      onClick={() => openReturnRow(entry, 'edit')} disabled={returnRecordSaving || returnDeletingId === entry.id}>
                      <Edit size={16} aria-hidden="true" />
                    </button>
                    <button type="button" className="btn btn-secondary site-out-action-icon site-out-delete"
                      aria-label={t('Delete Site Return')} title={t('Delete Site Return')}
                      onClick={() => deleteReturnRecord(entry)} disabled={returnRecordSaving || returnDeletingId === entry.id}>
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                </td>
              </tr>)}
            </tbody>
          </table></div>
          </section>
        </section>
      </section>}

      {activeTab === 'dispatch' && <>
      <section className="site-out-panel" aria-labelledby="site-out-history-title">
        <h2 id="site-out-history-title"><ClipboardList size={20} aria-hidden="true" />{t('Site Out Records')}
          {historyStatus === 'ready' && <small className="site-out-count">{history.total} {t('records')}</small>}
        </h2>
        <div className="site-out-export-actions">
          <button type="button" className="site-out-export-pdf" onClick={() => exportReport('pdf')}
            disabled={exporting || historyStatus !== 'ready' || !history.total}>
            <Download size={18} aria-hidden="true" /> PDF
          </button>
          <button type="button" className="site-out-export-excel" onClick={() => exportReport('excel')}
            disabled={exporting || historyStatus !== 'ready' || !history.total}>
            <FileSpreadsheet size={18} aria-hidden="true" /> Excel
          </button>
        </div>
        <div className="site-out-search-filters">
          <div className="site-out-search-input">
            <Search size={18} aria-hidden="true" />
            <input id="site-out-search" className="form-input" type="search" aria-label={t('Search')}
              placeholder={t('Item name or code...')}
              value={query.search} onChange={event => updateFilter('search', event.target.value)} />
          </div>
          <select className="form-input" aria-label={t('All Categories')} value={query.category}
            onChange={event => updateFilter('category', event.target.value)}>
            <option value="">{t('All Categories')}</option>
            {categories.map(category => <option key={category} value={category}>{category}</option>)}
          </select>
          <SearchableSelect className="form-input stock-person-select" aria-label={t('All Staff/Helpers')} value={query.handover_to}
            onValueChange={nextValue => updateFilter('handover_to', nextValue)}>
            <option value="">{t('All Staff/Helpers')}</option>
            {handoverNames.map(name => <option key={name} value={name}>{name}</option>)}
          </SearchableSelect>
        </div>
        <div className="site-out-date-filters">
          <fieldset>
            <legend className="form-label">{t('Filter Type')}</legend>
            <div className="site-out-date-modes">
              <label>
                <input type="radio" name="site-out-date-mode" value="fy" checked={query.dateMode === 'fy'}
                  onChange={event => updateFilter('dateMode', event.target.value)} />
                {t('Financial Year')}
              </label>
              <label>
                <input type="radio" name="site-out-date-mode" value="range" checked={query.dateMode === 'range'}
                  onChange={event => updateFilter('dateMode', event.target.value)} />
                {t('Date Range')}
              </label>
            </div>
          </fieldset>
          {query.dateMode === 'fy' ? (
            <div className="site-out-fiscal-year">
              <label className="form-label" htmlFor="site-out-fy">{t('Financial Year')}</label>
              <select id="site-out-fy" className="form-input" value={query.fiscalYear}
                onChange={event => updateFilter('fiscalYear', event.target.value)}>
                <option value="">{t('-- Select FY --')}</option>
                {['Current FY', 'Last FY', 'Previous FY'].map((label, index) => {
                  const year = currentFiscalYear - index;
                  return <option key={year} value={year}>{t(label)} ({year}-{String(year + 1).slice(-2)})</option>;
                })}
              </select>
            </div>
          ) : (
            <div className="site-out-date-range">
              <div>
                <label className="form-label" htmlFor="site-out-from">{t('From Date')}</label>
                <input id="site-out-from" className="form-input" type="date" value={query.from_date}
                  max={query.to_date || today} onChange={event => updateFilter('from_date', event.target.value)} />
              </div>
              <div>
                <label className="form-label" htmlFor="site-out-to">{t('To Date')}</label>
                <input id="site-out-to" className="form-input" type="date" value={query.to_date}
                  min={query.from_date || undefined} max={today} onChange={event => updateFilter('to_date', event.target.value)} />
              </div>
            </div>
          )}
        </div>

        <div className="site-out-table">
          <table className="premium-table record-table">
            <thead>
              <tr>
                {historyColumns.map(label => (
                  <th key={label} scope="col">
                    {label === 'Category (Auto)' ? <span className="site-out-category-heading">{t(label)}</span> : t(label)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {historyStatus === 'loading' && <tr><td colSpan={historyColumns.length} role="status">{t('Loading Site Out recordsÃ¢â‚¬Â¦')}</td></tr>}
              {historyStatus === 'error' && (
                <tr><td colSpan={historyColumns.length}><span role="alert">{t(historyError)}</span> <button type="button" className="btn btn-secondary" onClick={reload}>{t('Retry')}</button></td></tr>
              )}
              {historyStatus === 'ready' && history.records.length === 0 && <tr><td colSpan={historyColumns.length}>{t('No Site Out records found.')}</td></tr>}
              {historyStatus === 'ready' && history.records.map(record => (
                <tr key={record.id}>
                  <td data-label={t('Date')}>{displayDate(record.date)}</td>
                  <td data-label={t('Site Location')}>{record.location || record.projectName || 'Ã¢â‚¬â€'}</td>
                  <td data-label={t('Item Code')}>{record.itemCode}</td>
                  <td data-label={t('Item Name')}>
                    <div className="site-out-item-label">
                      <ItemThumbnail src={getCoverPhoto(itemsByCode.get(record.itemCode)?.photo_url)} itemName={record.itemName} />
                      <strong>{record.itemName}</strong>
                    </div>
                  </td>
                  <td data-label={t('Category')}>{record.category ? <span className="site-out-category-badge">{record.category}</span> : 'Ã¢â‚¬â€'}</td>
                  <td data-label={t('Quantity Out')}>{displayQuantity(record.quantity, record.unit)}</td>
                  <td data-label={t('Actions')}>
                    <div className="site-out-record-actions">
                      <button type="button" className="btn btn-secondary site-out-action-icon site-out-view"
                        onClick={() => setViewingRecord(record)} aria-label={t('View Site Out details')}
                        title={t('View Site Out details')} disabled={Boolean(deletingId)}>
                        <Eye size={16} aria-hidden="true" />
                      </button>
                      <button type="button" className="btn btn-secondary site-out-action-icon" onClick={() => openEdit(record)}
                        aria-label={t('Edit Site Out')} title={t('Edit Site Out')} disabled={saving || Boolean(deletingId)}>
                        <Edit size={16} aria-hidden="true" />
                      </button>
                      <button type="button" className="btn btn-secondary site-out-action-icon site-out-delete" onClick={() => deleteEntry(record)}
                        aria-label={t('Delete Site Out')} title={t('Delete Site Out')} disabled={saving || Boolean(deletingId)}>
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {historyStatus === 'ready' && history.totalPages > 0 && (
          <div className="pagination-container">
            <button type="button" className="pagination-btn" disabled={query.page <= 1}
              onClick={() => setQuery(previous => ({ ...previous, page: previous.page - 1 }))}>{t('Previous')}</button>
            <span>{t('Page')} {query.page} / {history.totalPages}</span>
            <button type="button" className="pagination-btn" disabled={query.page >= history.totalPages}
              onClick={() => setQuery(previous => ({ ...previous, page: previous.page + 1 }))}>{t('Next')}</button>
          </div>
        )}
      </section>

      </>}

      {returnRowModal && (
        <Modal isOpen onClose={closeReturnRow}
          title={t(returnRowModal.mode === 'edit' ? 'Edit Site Return' : 'Site Return Details')}>
          {returnRowModal.mode === 'view' ? (
            <dl className="site-out-return-detail-grid">
              <dt>{t('Date')}</dt><dd>{displayDate(returnRowModal.entry.date)}</dd>
              <dt>{t('Time')}</dt><dd>{formatTime12h(returnRowModal.entry.time) || 'â€”'}</dd>
              <dt>{t('Site Name')}</dt><dd>{returnRowModal.entry.location || 'â€”'}</dd>
              <dt>{t('Item Code')}</dt><dd>{returnRowModal.entry.itemCode}</dd>
              <dt>{t('Item Name')}</dt><dd>{returnRowModal.entry.itemName}</dd>
              <dt>{t('Category')}</dt><dd>{returnRowModal.entry.category || 'â€”'}</dd>
              <dt>{t('Quantity Return')}</dt><dd>{displayQuantity(returnRowModal.entry.quantity, returnRowModal.entry.unit)}</dd>
              <dt>{t('Condition')}</dt><dd>{t(returnRowModal.entry.condition || 'â€”')}</dd>
              <dt>{t('Received From')}</dt><dd>{returnRowModal.entry.receivedFrom || 'â€”'}</dd>
              <dt>{t('Record Type')}</dt><dd>{returnRowModal.entry.siteOutId ? t('Linked to Site Out') : t('Standalone Site Return')}</dd>
            </dl>
          ) : returnRecordDraft && (
            <form onSubmit={saveReturnRecord}>
              <div className="site-out-fields">
                <DateTimeFields prefix="site-return-record-edit" values={returnRecordDraft}
                  onChange={(key, value) => setReturnRecordDraft(previous => ({ ...previous, [key]: value }))}
                  latestDate={today}
                  earliestDate={allRecords.find(record => record.id === returnRecordDraft.siteOutId)?.date
                    ? displayDate(allRecords.find(record => record.id === returnRecordDraft.siteOutId).date) : undefined} />
                <div className="form-group">
                  <label className="form-label" htmlFor="site-return-record-edit-name">{t('Site Name')}<RequiredMark /></label>
                  <input id="site-return-record-edit-name" className="form-input" value={returnRecordDraft.siteName}
                    onChange={event => setReturnRecordDraft(previous => ({ ...previous, siteName: event.target.value }))}
                    maxLength={200} required />
                </div>
                <SiteItemPicker id="site-return-record-edit-item" label="Returned Item" items={items}
                  value={returnRecordDraft.itemCode}
                  selectedText={itemsByCode.get(returnRecordDraft.itemCode)
                    ? `${returnRecordDraft.itemCode} ${itemsByCode.get(returnRecordDraft.itemCode).item_name}`
                    : returnRecordDraft.itemCode}
                  onSelect={itemCode => setReturnRecordDraft(previous => ({ ...previous, itemCode }))}
                  disabled={returnRecordSaving || stockStatus !== 'ready'} required />
                <div className="form-group">
                  <label className="form-label" htmlFor="site-return-record-edit-quantity">{t('Quantity Return')}<RequiredMark /></label>
                  <input id="site-return-record-edit-quantity" className="form-input" type="number" min="0" step="any"
                    value={returnRecordDraft.quantity} onChange={event => setReturnRecordDraft(previous => ({ ...previous, quantity: event.target.value }))}
                    required />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="site-return-record-edit-person">{t('Received From')}<RequiredMark /></label>
                  <SearchableSelect id="site-return-record-edit-person" className="form-input stock-person-select"
                    value={returnRecordDraft.receivedFrom}
                    onValueChange={nextValue => setReturnRecordDraft(previous => ({ ...previous, receivedFrom: nextValue }))}
                    required>
                    <option value="">{t('Select staff or helper')}</option>
                    {returnRecordDraft.receivedFrom && !staff.some(person => person.name === returnRecordDraft.receivedFrom) &&
                      <option value={returnRecordDraft.receivedFrom}>{returnRecordDraft.receivedFrom}</option>}
                    {staff.map(person => <option key={person.id} value={person.name}>{person.name}{person.type && ` (${person.type})`}</option>)}
                  </SearchableSelect>
                </div>
                <ReturnCondition id="site-return-record-edit-condition" value={returnRecordDraft.condition}
                  onChange={condition => setReturnRecordDraft(previous => ({ ...previous, condition }))} />
              </div>
              {returnRecordError && <p role="alert" className="auth-error">{t(returnRecordError)}</p>}
              <div className="site-out-actions">
                <button type="button" className="btn btn-secondary" onClick={closeReturnRow} disabled={returnRecordSaving}>{t('Cancel')}</button>
                <button type="submit" className="btn btn-primary" disabled={returnRecordSaving || stockStatus !== 'ready'}>
                  {returnRecordSaving ? t('Savingâ€¦') : t('Save Changes')}
                </button>
              </div>
            </form>
          )}
        </Modal>
      )}

      {viewingRecord && (
        <Modal isOpen onClose={closeDetails} title={t(returnValues ? 'Record Return' : 'Site Out Details')}>
          {returnValues ? (
            <>
              <p>{[viewingRecord.location || viewingRecord.projectName, viewingRecord.itemName].filter(Boolean).join(' Ã‚Â· ')}</p>
              <p className="site-out-secondary">{t('Outstanding')} {displayQuantity(viewingRecord.remainingQuantity, viewingRecord.unit)}</p>
              {returnError && <p role="alert" className="auth-error">{t(returnError)}</p>}
              <form onSubmit={saveReturn}>
                <div className="site-out-fields">
                  <DateTimeFields prefix="site-return" values={returnValues} onChange={updateReturn}
                    latestDate={today} earliestDate={displayDate(viewingRecord.date)} />
                  <SiteItemPicker id="site-return-item" label="Returned Item" items={items}
                    value={returnValues.itemCode}
                    selectedText={itemsByCode.get(returnValues.itemCode)
                      ? `${returnValues.itemCode} ${itemsByCode.get(returnValues.itemCode).item_name}`
                      : returnValues.itemCode}
                    onSelect={itemCode => updateReturn('itemCode', itemCode)}
                    disabled={stockStatus !== 'ready' || returnSaving} required />
                  <div className="form-group">
                    <label className="form-label" htmlFor="site-return-quantity">
                      {t('Return Quantity')}{itemsByCode.get(returnValues.itemCode)?.unit && ` (${itemsByCode.get(returnValues.itemCode).unit})`}<RequiredMark />
                    </label>
                    <input id="site-return-quantity" className="form-input" type="number" min="0" step="any"
                      value={returnValues.quantity} placeholder={t('Enter return quantity')}
                      onChange={event => updateReturn('quantity', event.target.value)} required />
                  </div>
                  <ReturnCondition id="site-return-condition" value={returnValues.condition}
                    onChange={value => updateReturn('condition', value)} />
                </div>
                <div className="site-out-actions">
                  <button type="button" className="btn btn-secondary" onClick={closeDetails} disabled={returnSaving}>{t('Cancel')}</button>
                  <button type="submit" className="btn btn-primary" disabled={returnSaving}>{returnSaving ? t('SavingÃ¢â‚¬Â¦') : t('Save Return')}</button>
                </div>
              </form>
            </>
          ) : (
            <SiteOutDetails record={viewingRecord} photoData={itemsByCode.get(viewingRecord.itemCode)?.photo_url}
              onReturn={openReturn} />
          )}
        </Modal>
      )}
    </div>
  );
};

export default SiteOut;
