import React, { Children, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { t } from '../utils/translator';

export default function SearchableSelect({ children, value, onValueChange, required, disabled, searchPlaceholder, ...inputProps }) {
  const input = useRef(null);
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(-1);
  const [position, setPosition] = useState(null);
  const options = Children.toArray(children)
    .filter(child => React.isValidElement(child) && child.type === 'option')
    .map(option => ({
      value: option.props.value,
      label: Children.toArray(option.props.children).join('')
    }));
  const selected = options.find(option => option.value === value);
  const emptyLabel = options.find(option => option.value === '')?.label;
  const search = query.trim().toLocaleLowerCase();
  const matches = options.filter(option => (
    (option.value !== '' || (!required && !search)) && option.label.toLocaleLowerCase().includes(search)
  ));

  useLayoutEffect(() => {
    if (!open) return;
    const placeList = () => {
      const box = input.current.getBoundingClientRect();
      const below = window.innerHeight - box.bottom;
      const above = below < 180 && box.top > below;
      setPosition({
        left: box.left, width: box.width, maxHeight: Math.min(240, Math.max(0, (above ? box.top : below) - 8)),
        ...(above ? { bottom: window.innerHeight - box.top + 2 } : { top: box.bottom + 2 })
      });
    };
    placeList();
    window.addEventListener('resize', placeList);
    window.addEventListener('scroll', placeList, true);
    return () => {
      window.removeEventListener('resize', placeList);
      window.removeEventListener('scroll', placeList, true);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (open && active >= 0) document.getElementById(listId + '-' + active)?.scrollIntoView({ block: 'nearest' });
  }, [active, open, listId]);

  const begin = () => {
    if (!open) { setQuery(''); setActive(-1); setOpen(true); }
  };
  const choose = option => {
    onValueChange(option.value);
    setOpen(false);
  };
  useLayoutEffect(() => {
    if (!open && document.activeElement === input.current) input.current.select();
  }, [open]);
  const onKeyDown = event => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      begin();
      setActive(index => event.key === 'ArrowDown' ? Math.min(index + 1, matches.length - 1) : Math.max(index - 1, 0));
    } else if (open && event.key === 'Enter') {
      event.preventDefault();
      if (matches[active]) choose(matches[active]);
      else if (search && matches.length === 1) choose(matches[0]);
    } else if (open && event.key === 'Escape') {
      event.stopPropagation();
      setOpen(false);
    }
  };

  return <>
    <input {...inputProps} className={['name-search-input', inputProps.className].filter(Boolean).join(' ')}
      ref={input} type="text" role="combobox" autoComplete="off"
      disabled={disabled} required={required} aria-autocomplete="list" aria-expanded={open}
      aria-controls={open ? listId : undefined}
      aria-activedescendant={open && matches[active] ? listId + '-' + active : undefined}
      placeholder={open ? searchPlaceholder || t('Search name...') : emptyLabel}
      value={open ? query : (value ? selected?.label || '' : '')}
      onFocus={begin} onClick={begin} onBlur={() => setOpen(false)} onKeyDown={onKeyDown}
      onChange={event => { setOpen(true); setQuery(event.target.value); setActive(-1); }} />
    {open && !disabled && position && createPortal(
      <div id={listId} role="listbox" aria-label={inputProps['aria-label'] || emptyLabel}
        className="name-search-options" style={position}>
        {matches.map((option, index) => (
          <div key={index} id={listId + '-' + index} role="option" aria-selected={option.value === value}
            className={active === index ? 'active' : undefined}
            onMouseDown={event => event.preventDefault()} onClick={() => choose(option)}>
            {option.label}
          </div>
        ))}
        {!matches.length && <div role="status">{t('No matching names')}</div>}
      </div>, document.body)}
  </>;
}
