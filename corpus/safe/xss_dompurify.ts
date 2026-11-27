// Safe: value passed through DOMPurify before innerHTML.
el.innerHTML = DOMPurify.sanitize(location.hash);
