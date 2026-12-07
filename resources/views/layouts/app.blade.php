
<!doctype html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">

    <title>@yield('title', 'KasFlow â€” Keuangan')</title>

    <!-- Google Fonts -->
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>

    <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap" rel="stylesheet">

    <!-- Bootstrap Icons -->
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css">

    <!-- Main CSS -->
    <link rel="stylesheet" href="{{ asset('css/webapp.css') }}?v=3">

    @stack('styles')
</head>

<body>

    <!-- Main Content -->
    @yield('content')

    <!-- Toast Notification -->
    <div
        id="toast-root"
        class="toast-root"
        aria-live="polite">
    </div>

 <!-- API Configuration -->
<script>
    window.APP_CONFIG = {
        apiBase: '/api'
    };
</script>

    <!-- Main JavaScript -->
    <script src="{{ asset('js/webapp.js') }}?v=5"></script>

    @stack('scripts')

</body>
</html>
