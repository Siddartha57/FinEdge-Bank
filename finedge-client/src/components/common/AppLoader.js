function AppLoader({ message = 'Loading application...' }) {
  return (
    <div className="centered-message">
      <div className="loader" aria-hidden="true" />
      <p>{message}</p>
    </div>
  );
}

export default AppLoader;
