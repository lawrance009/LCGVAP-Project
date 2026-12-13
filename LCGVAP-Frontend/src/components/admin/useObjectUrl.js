import { useEffect, useMemo } from 'react';

/** Preview URL for a chosen File, revoked when the file changes or the component unmounts. */
export default function useObjectUrl(file) {
  const url = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  return url;
}
