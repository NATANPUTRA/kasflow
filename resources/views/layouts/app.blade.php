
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
    <link rel="stylesheet" href="{{ asset('css/webapp.css') }}?v=8">

    @stack('styles')
</head>

<body>

    <!-- Main Content -->
    @yield('content')

    <!-- KasFlow animated loading -->
    <div id="kasflow-loader" class="kasflow-loader" aria-hidden="true">
        <div class="kasflow-loader-card">
            <div class="kasflow-loader-scene" id="kasflow-loader-scene" data-kind="wallet">
                <div class="loader-glow"></div>
                <div class="loader-wallet"><span></span></div>
                <div class="loader-money loader-money-one">Rp</div>
                <div class="loader-money loader-money-two">Rp</div>
                <div class="loader-coin loader-coin-one">+</div>
                <div class="loader-coin loader-coin-two">+</div>
                <div class="loader-receipt"><i></i><i></i><i></i></div>
                <div class="loader-chart"><i></i><i></i><i></i><i></i></div>
            </div>
            <div class="kasflow-loader-brand">Kas<span>Flow</span></div>
            <div class="kasflow-loader-message" id="kasflow-loader-message">Menyiapkan keuangan...</div>
            <div class="kasflow-loader-track"><span></span></div>
        </div>
    </div>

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
    <script src="{{ asset('js/webapp.js') }}?v=7"></script>

    @stack('scripts')

</body>
</html>
