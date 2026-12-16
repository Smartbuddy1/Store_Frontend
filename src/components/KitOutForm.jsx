import { indiaNow, staffLabel } from '../utils/stockMovement';
import useStockSave from '../utils/useStockSave';
import React, { useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../utils/api';
import { t } from '../utils/translator';
import RequiredMark from './RequiredMark';
import SearchableSelect from './SearchableSelect';

export default function KitOutForm({ staff, stock, onDispatched, busy, setBusy }) {
  const [kits, setKits] = useState([]);
  const [status, setStatus] = useState('loading');
  const { save, createOnce } = useStockSave();
  const [initialMovement] = useState(indiaNow);
  const [date, setDate] = useState(initialMovement.date);
  const [time, setTime] = useState(initialMovement.time);
  const [staffId, setStaffId] = useState('');
  const [kitId, setKitId] = useState('');
  const [kitQuantity, setKitQuantity] = useState('1');
  const [editedTotals, setEditedTotals] = useState({});
  const [selected, setSelected] = useState(new Set());
  const kit = kits.find(entry => entry.id === kitId);
  const lines = kit?.kitItems ?? [];
  const count = Number(kitQuantity);
  const validCount = Number.isSafeInteger(count) && count > 0;

  function quantityOut(line) {
    if (!validCount) return '';
    return editedTotals[line.id] ?? Number((line.quantity * count).toPrecision(15));
  }

  useEffect(() => {
    if (status !== 'loading') return;
    let active = true;
    api.kits.getAll().then(data => {
      if (!active) return;
      setKits(data);
      setStatus('ready');
    }).catch(() => { if (active) setStatus('error'); });
    return () => { active = false; };
  }, [status]);

  function chooseKit(id) {
    setKitId(id);
    setSelected(new Set());
    setEditedTotals({});
  }

  function toggleItem(id) {
    setSelected(previous => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function reset() {
    chooseKit('');
    setKitQuantity('1');
    setStaffId('');
    setTime(indiaNow().time);
  }

  async function dispatch(event) {
    event.preventDefault();
    if (busy || !kit || !staffId || !selected.size || !validCount) return;
    const overrides = {};
    for (const id of selected) {
      if (editedTotals[id] === undefined) continue;
      const total = Number(editedTotals[id]);
      if (!Number.isFinite(total) || total <= 0) {
        toast.error(t('Enter a quantity greater than zero.'));
        return;
      }
      overrides[id] = total;
    }
    return save(async () => {
      setBusy(true);
      try {
        await createOnce(api.stockOut.dispatchKit, {
          date, time, kit_id: kit.id, staff_id: staffId, kit_item_ids: [...selected],
          kit_quantity: count, quantity_overrides: overrides
        });
        toast.success(t('Selected kit items dispatched.'));
        reset();
        onDispatched();
      } catch (error) {
        toast.error(error.message);
      } finally {
        setBusy(false);
      }
    });
  }

  return (
    <form className="kit-out" onSubmit={dispatch}>
      <fieldset disabled={busy}>
        <div className="entry-fields kit-out-fields">
          <div>
            <label className="form-label" htmlFor="kit-out-date">{t('Date')}<RequiredMark /></label>
            <input className="form-input" id="kit-out-date" type="date" required max={indiaNow().date}
              value={date} onChange={event => setDate(event.target.value)} />
          </div>
          <div>
            <label className="form-label" htmlFor="kit-out-time">{t('Time')}<RequiredMark /></label>
            <input className="form-input" id="kit-out-time" type="time" required max={date === indiaNow().date ? indiaNow().time : undefined}
              value={time} onChange={event => setTime(event.target.value)} />
          </div>
          <div>
            <label className="form-label" htmlFor="kit-out-kit">{t('Select Kit')}<RequiredMark /></label>
            <SearchableSelect id="kit-out-kit" className="form-input" aria-label={t('Select Kit')}
              value={kitId} onValueChange={chooseKit} disabled={busy || !kits.length}
              searchPlaceholder={t('Search kits...')} required>
              <option value="">{t(status === 'loading' ? 'Loading...' : 'Select Kit')}</option>
              {kits.map(entry => <option key={entry.id} value={entry.id}>{entry.kitName}</option>)}
            </SearchableSelect>
          </div>
          <div>
            <label className="form-label" htmlFor="kit-out-count">{t('Kit Quantity')}<RequiredMark /></label>
            <input className="form-input" id="kit-out-count" type="number" inputMode="numeric"
              required min="1" step="1" value={kitQuantity} onChange={event => {
                setKitQuantity(event.target.value);
                setEditedTotals({});
              }} />
          </div>
          <div>
            <label className="form-label" htmlFor="kit-out-person">{t('Handover To')}<RequiredMark /></label>
            <SearchableSelect id="kit-out-person" className="form-input" aria-label={t('Handover To')}
              value={staffId} onValueChange={setStaffId} required disabled={busy}>
              <option value="">{t('Select Name')}</option>
              {staff.map(person => <option key={person.id} value={person.id}>{staffLabel(person, staff)}</option>)}
            </SearchableSelect>
          </div>
        </div>
        {status === 'error' && <p role="alert">{t('Could not load kits.')} <button type="button"
          className="btn btn-secondary" onClick={() => setStatus('loading')}>{t('Retry')}</button></p>}
        {status === 'ready' && !kits.length && <p>{t('No kits available.')}</p>}
        {kit && !lines.length && <p>{t('This kit has no items.')}</p>}
        {lines.length > 0 && (
          <div className="kit-out-list">
            <div className="kit-out-summary">
              <label><input type="checkbox" checked={selected.size === lines.length}
                onChange={event => setSelected(new Set(event.target.checked ? lines.map(line => line.id) : []))} />
                {t('Select All')}</label>
              <strong aria-live="polite">{t('Selected')} {selected.size} / {lines.length}</strong>
            </div>
            {lines.map(line => {
              const unit = line.unit || line.item?.unit || '';
              const whole = ['nos', 'pcs', 'box', 'set', 'pairs'].includes(unit.toLowerCase());
              return (
                <div key={line.id} className="kit-out-row">
                  <label className="kit-out-item">
                    <input type="checkbox" checked={selected.has(line.id)} onChange={() => toggleItem(line.id)} />
                    <span><strong>{line.item?.itemName || line.itemCode}</strong><small>{line.itemCode}</small></span>
                  </label>
                  <span><small>{t('Current Stock')}</small>{stock[line.itemCode] ?? '–'} {line.item?.unit}</span>
                  <label className="kit-out-quantity">
                    <small>{t('Quantity Out')} ({unit})</small>
                    <input className="form-input" type="number" inputMode={whole ? 'numeric' : 'decimal'}
                      aria-label={t('Quantity Out') + ' ' + line.itemCode + ' (' + unit + ')'}
                      disabled={!selected.has(line.id) || !validCount} required
                      min={whole ? 1 : 0} step={whole ? 1 : 'any'} value={quantityOut(line)}
                      onChange={event => {
                        const value = event.target.value;
                        setEditedTotals(previous => ({ ...previous, [line.id]: value }));
                      }} />
                  </label>
                </div>
              );
            })}
          </div>
        )}
        <div className="form-actions">
          <button type="button" className="btn btn-secondary" onClick={reset}>{t('Cancel')}</button>
          <button type="submit" className="btn btn-primary" disabled={busy || !selected.size || !staffId || !validCount}>
            <Send size={17} aria-hidden="true" />{t(busy ? 'Dispatching...' : 'Dispatch')}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
