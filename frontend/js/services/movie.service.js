window.MovieService = {
  list: () => fetch("/api/movies").then(response => response.json()),
  details: id => fetch(`/api/movies/${id}`).then(response => response.json())
};
