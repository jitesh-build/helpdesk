import { priorityLabel, statusLabel } from '../constants.js';

export const StatusBadge = ({ value }) => (
  <span className={`pill status-${value}`}>{statusLabel(value)}</span>
);

export const PriorityBadge = ({ value }) => (
  <span className={`pill priority-${value}`}>{priorityLabel(value)}</span>
);
