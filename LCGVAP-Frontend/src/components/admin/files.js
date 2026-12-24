import { getSignedFileUrl } from '../../services/api';
import getFileUrl from '../../utils/getFileUrl';
import { notifyError } from './dialogs';

/**
 * Open a stored document (certificate, upload) in a new tab.
 * The tab is opened synchronously so pop-up blockers allow it, then pointed
 * at the signed URL once the server returns it.
 */
export const openProtectedFile = async (file, failureMessage = 'The document could not be opened.') => {
  if (!file) return;
  const tab = window.open('', '_blank');
  try {
    const url = await getSignedFileUrl(file.startsWith('http') ? file : getFileUrl(file));
    if (tab) {
      tab.opener = null;
      tab.location.href = url;
    } else {
      window.open(url, '_blank', 'noopener');
    }
  } catch (error) {
    tab?.close();
    notifyError(error, failureMessage);
  }
};
