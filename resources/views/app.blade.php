@extends('layouts.app')

@section('title', 'KasFlow — Keuangan')

@section('content')
    <div id="app"></div>
@endsection

@push('scripts')
    <script src="{{ asset('js/webapp.js') }}" defer></script>
@endpush
